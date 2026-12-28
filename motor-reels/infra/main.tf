terraform {
  required_providers {
    aws    = { source = "hashicorp/aws", version = ">= 5.0" }
    random = { source = "hashicorp/random", version = ">= 3.5" }
  }
}
provider "aws" {
  region = "us-east-1"
}
variable "ig_user_id" { type = string }
variable "bucket" {
  type    = string
  default = "eventos-historicos-instagram-videos"
}
variable "token_param" {
  type    = string
  default = "eventos-historicos-instagram-access-token"
}
variable "openai_param" {
  type        = string
  description = "SecureString no SSM com a chave da OpenAI"
  default     = "eventos-historicos-openai-api-key"
}
variable "openai_modelo" {
  type    = string
  default = "gpt-6.1-terra"
}
variable "email_avisos" {
  type        = string
  description = "E-mail que recebe os vídeos para aprovar"
}
variable "agenda_ligada" {
  type    = bool
  default = false
}
variable "agenda_cron" {
  type        = string
  description = "Quando produzir (horário de Brasília)"
  default     = "cron(41 15 ? * TUE,FRI *)"
}
variable "imagem_tag" { type = string }
variable "publicacao" {
  type        = string
  description = "manual = guarda prévia e espera aprovação; automatica = publica sozinho"
  default     = "manual"
}

locals {
  nome      = "eventos-historicos-motor-reels"
  motor_arn = "arn:aws:lambda:us-east-1:${data.aws_caller_identity.eu.account_id}:function:eventos-historicos-motor-reels"
}
data "aws_caller_identity" "eu" {}

resource "aws_ecr_repository" "motor" {
  name = local.nome
}
data "aws_iam_policy_document" "confia" {
  for_each = toset(["lambda", "scheduler"])
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["${each.key}.amazonaws.com"]
    }
  }
}
resource "aws_iam_role" "lambda" {
  name               = "${local.nome}-lambda"
  assume_role_policy = data.aws_iam_policy_document.confia["lambda"].json
}
resource "aws_iam_role_policy_attachment" "logs" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}
resource "aws_iam_role_policy" "lambda" {
  role = aws_iam_role.lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["polly:SynthesizeSpeech"], Resource = "*" },
      { Effect = "Allow", Action = ["s3:PutObject", "s3:GetObject"], Resource = "arn:aws:s3:::${var.bucket}/motor/*" },
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = [for p in [var.token_param, var.openai_param] : "arn:aws:ssm:us-east-1:${data.aws_caller_identity.eu.account_id}:parameter/${trimprefix(p, "/")}"] },
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = aws_ssm_parameter.painel.arn },
      { Effect = "Allow", Action = ["sns:Publish"], Resource = aws_sns_topic.avisos.arn },
      { Effect = "Allow", Action = ["lambda:InvokeFunction"], Resource = local.motor_arn }
    ]
  })
}
resource "aws_lambda_function" "motor" {
  function_name = local.nome
  role          = aws_iam_role.lambda.arn
  package_type  = "Image"
  image_uri     = "${aws_ecr_repository.motor.repository_url}:${var.imagem_tag}"
  timeout       = 900
  memory_size   = 3008
  ephemeral_storage {
    size = 2048
  }
  environment {
    variables = {
      BUCKET           = var.bucket
      IG_USER_ID       = var.ig_user_id
      IG_TOKEN_PARAM   = var.token_param
      OPENAI_KEY_PARAM = var.openai_param
      OPENAI_MODELO    = var.openai_modelo
      PUBLICACAO       = var.publicacao
      POLLY_VOZ        = "Thiago"
      TEMPO_ROTEIRO    = "500"
      AVISOS_TOPICO        = aws_sns_topic.avisos.arn
      PAINEL_URL           = aws_lambda_function_url.painel.function_url
      PAINEL_SEGREDO_PARAM = aws_ssm_parameter.painel.name
    }
  }
}
# Sem repetição automática: evita publicar o mesmo vídeo duas vezes.
resource "aws_lambda_function_event_invoke_config" "motor" {
  function_name          = aws_lambda_function.motor.function_name
  maximum_retry_attempts = 0
}
resource "aws_iam_role" "agenda" {
  name               = "${local.nome}-agenda"
  assume_role_policy = data.aws_iam_policy_document.confia["scheduler"].json
}
resource "aws_iam_role_policy" "agenda" {
  role   = aws_iam_role.agenda.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Action = "lambda:InvokeFunction", Resource = aws_lambda_function.motor.arn }] })
}
resource "aws_scheduler_schedule" "semanal" {
  name                         = local.nome
  schedule_expression          = var.agenda_cron
  state                        = var.agenda_ligada ? "ENABLED" : "DISABLED"
  schedule_expression_timezone = "America/Sao_Paulo"
  flexible_time_window {
    mode = "OFF"
  }
  target {
    arn      = aws_lambda_function.motor.arn
    role_arn = aws_iam_role.agenda.arn
    retry_policy {
      maximum_retry_attempts = 0
    }
  }
}
resource "aws_cloudwatch_metric_alarm" "erros" {
  alarm_name          = "${local.nome}-erros"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.motor.function_name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.avisos.arn]
}

# ---------- avisos por e-mail e página de aprovação ----------
resource "aws_sns_topic" "avisos" {
  name = "${local.nome}-avisos"
}
resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.avisos.arn
  protocol  = "email"
  endpoint  = var.email_avisos
}
resource "random_password" "painel" {
  length  = 48
  special = false
}
resource "aws_ssm_parameter" "painel" {
  name  = "${local.nome}-painel-segredo"
  type  = "SecureString"
  value = random_password.painel.result
}
resource "aws_iam_role" "painel" {
  name               = "${local.nome}-painel"
  assume_role_policy = data.aws_iam_policy_document.confia["lambda"].json
}
resource "aws_iam_role_policy_attachment" "painel_logs" {
  role       = aws_iam_role.painel.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}
# A página não tem acesso ao token do Instagram nem à chave da OpenAI.
resource "aws_iam_role_policy" "painel" {
  role = aws_iam_role.painel.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject"], Resource = "arn:aws:s3:::${var.bucket}/motor/*" },
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = aws_ssm_parameter.painel.arn },
      { Effect = "Allow", Action = ["lambda:InvokeFunction"], Resource = local.motor_arn }
    ]
  })
}
resource "aws_lambda_function" "painel" {
  function_name = "${local.nome}-painel"
  role          = aws_iam_role.painel.arn
  package_type  = "Image"
  image_uri     = "${aws_ecr_repository.motor.repository_url}:${var.imagem_tag}"
  timeout       = 30
  memory_size   = 512
  image_config {
    command = ["src/painel.handler"]
  }
  environment {
    variables = {
      BUCKET               = var.bucket
      MOTOR_FUNCAO         = local.nome
      PAINEL_SEGREDO_PARAM = aws_ssm_parameter.painel.name
    }
  }
}
resource "aws_lambda_function_url" "painel" {
  function_name      = aws_lambda_function.painel.function_name
  authorization_type = "NONE" # quem protege é o link assinado, conferido em src/avisos.js
}
# Desde outubro de 2025 a AWS exige as duas permissões em URLs novas.
resource "aws_lambda_permission" "painel_url" {
  statement_id           = "UrlPublica"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.painel.function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}
resource "aws_lambda_permission" "painel_invoke" {
  statement_id             = "UrlPublicaInvoke"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.painel.function_name
  principal                = "*"
  invoked_via_function_url = true # se a versão do provider não aceitar, use: aws lambda add-permission --invoked-via-function-url
}
