terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = ">= 5.0" }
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
variable "imagem_tag" { type = string }
variable "publicacao" {
  type        = string
  description = "manual = guarda prévia e espera aprovação; automatica = publica sozinho"
  default     = "manual"
}

locals {
  nome = "eventos-historicos-motor-reels"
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
      { Effect = "Allow", Action = ["ssm:GetParameter"], Resource = [for p in [var.token_param, var.openai_param] : "arn:aws:ssm:us-east-1:${data.aws_caller_identity.eu.account_id}:parameter/${trimprefix(p, "/")}"] }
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
  schedule_expression          = "cron(0 18 ? * SUN *)"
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
}
