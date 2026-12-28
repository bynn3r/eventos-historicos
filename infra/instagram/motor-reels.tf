# ─── Motor Reels (vídeo com fotos reais) — ETAPA 3, agendamento desativado ────
#
# Mesmo state/provider de main.tf. Reaproveita o bucket de vídeos existente
# (aws_s3_bucket.videos) e a role do EventBridge Scheduler (aws_iam_role.scheduler),
# só acrescentando uma policy nova de invocação. Tudo o mais (ECR, role do Lambda,
# o Lambda por imagem, o alarme e o projeto CodeBuild) é novo e isolado.
#
# Publicação continua manual (var.motor_reels_publicacao = "manual"): o Lambda
# gera e guarda o vídeo, não publica sozinho no Instagram.

locals {
  motor_reels_nome = "eventos-historicos-motor-reels"
}

variable "motor_reels_imagem_tag" {
  description = "Tag da imagem Docker do motor-reels no ECR (gerada pelo CodeBuild)"
  type        = string
  default     = "latest"
}

variable "motor_reels_openai_param" {
  description = "Nome do parâmetro SSM (SecureString) com a chave da OpenAI usada pelo motor-reels. Já existe no SSM (não é criado por este Terraform)."
  type        = string
  default     = "eventos-historicos-openai-api-key"
}

variable "motor_reels_openai_modelo" {
  description = "Modelo da OpenAI usado pelo motor-reels"
  type        = string
  default     = "gpt-6.1-terra"
}

variable "motor_reels_publicacao" {
  description = "manual = guarda prévia e espera aprovação; automatica = publica sozinho"
  type        = string
  default     = "manual"
}

variable "motor_reels_polly_voz" {
  description = "Voz do Amazon Polly usada pelo motor-reels"
  type        = string
  default     = "Thiago"
}

variable "motor_reels_tempo_roteiro" {
  description = "Orçamento de tempo (segundos) para pesquisar/escrever/corrigir o roteiro, deixando o resto dos 900s da Lambda para o render do vídeo"
  type        = string
  default     = "360"
}

# ─── ECR ───────────────────────────────────────────────────────────────────────

resource "aws_ecr_repository" "motor_reels" {
  name = local.motor_reels_nome
  tags = local.tags
}

# ─── IAM — role do Lambda (mínima, própria) ───────────────────────────────────

data "aws_iam_policy_document" "motor_reels_lambda_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "motor_reels_lambda" {
  name               = "${local.motor_reels_nome}-lambda"
  assume_role_policy = data.aws_iam_policy_document.motor_reels_lambda_assume_role.json
  tags               = local.tags
}

resource "aws_iam_role_policy_attachment" "motor_reels_lambda_basic" {
  role       = aws_iam_role.motor_reels_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

data "aws_iam_policy_document" "motor_reels_lambda_permissions" {
  statement {
    actions   = ["polly:SynthesizeSpeech"]
    resources = ["*"]
  }
  statement {
    actions   = ["s3:PutObject", "s3:GetObject"]
    resources = ["${aws_s3_bucket.videos.arn}/motor/*"]
  }
  statement {
    actions = ["ssm:GetParameter"]
    resources = [
      "arn:aws:ssm:${var.aws_region}:*:parameter/${var.instagram_token_param}",
      "arn:aws:ssm:${var.aws_region}:*:parameter/${var.motor_reels_openai_param}",
    ]
  }
}

resource "aws_iam_role_policy" "motor_reels_lambda" {
  name   = "motor-reels-permissions"
  role   = aws_iam_role.motor_reels_lambda.id
  policy = data.aws_iam_policy_document.motor_reels_lambda_permissions.json
}

# ─── Lambda (por imagem) ───────────────────────────────────────────────────────

resource "aws_lambda_function" "motor_reels" {
  function_name = local.motor_reels_nome
  role          = aws_iam_role.motor_reels_lambda.arn
  package_type  = "Image"
  image_uri     = "${aws_ecr_repository.motor_reels.repository_url}:${var.motor_reels_imagem_tag}"
  architectures = ["x86_64"]
  timeout       = 900
  memory_size   = 3008

  ephemeral_storage {
    size = 2048
  }

  environment {
    variables = {
      BUCKET           = aws_s3_bucket.videos.id
      IG_USER_ID       = var.ig_user_id
      IG_TOKEN_PARAM   = var.instagram_token_param
      OPENAI_KEY_PARAM = var.motor_reels_openai_param
      OPENAI_MODELO    = var.motor_reels_openai_modelo
      PUBLICACAO       = var.motor_reels_publicacao
      POLLY_VOZ        = var.motor_reels_polly_voz
      TEMPO_ROTEIRO    = var.motor_reels_tempo_roteiro
    }
  }

  tags = local.tags
}

# Sem repetição automática: evita publicar/gastar o mesmo vídeo duas vezes.
resource "aws_lambda_function_event_invoke_config" "motor_reels" {
  function_name          = aws_lambda_function.motor_reels.function_name
  maximum_retry_attempts = 0
}

# ─── Scheduler — reaproveita a role existente, só acrescenta a policy de invoke ─

resource "aws_iam_role_policy" "scheduler_invoke_motor_reels" {
  name = "invoke-motor-reels-lambda"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action   = "lambda:InvokeFunction"
      Effect   = "Allow"
      Resource = aws_lambda_function.motor_reels.arn
    }]
  })
}

resource "aws_scheduler_schedule" "motor_reels" {
  name       = local.motor_reels_nome
  group_name = "default"

  # Desativado: nada dispara sozinho até ser ligado de propósito.
  state = "DISABLED"

  flexible_time_window {
    mode = "OFF"
  }

  schedule_expression          = "cron(0 18 ? * SUN *)"
  schedule_expression_timezone = var.schedule_timezone

  target {
    arn      = aws_lambda_function.motor_reels.arn
    role_arn = aws_iam_role.scheduler.arn

    retry_policy {
      maximum_retry_attempts = 0
    }
  }
}

# ─── Alarme de erros ────────────────────────────────────────────────────────────

resource "aws_cloudwatch_metric_alarm" "motor_reels_erros" {
  alarm_name          = "${local.motor_reels_nome}-erros"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.motor_reels.function_name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  tags                = local.tags
}

# ─── CodeBuild (sem CodePipeline) — gera a imagem linux/amd64 e publica no ECR ─

data "aws_iam_policy_document" "motor_reels_codebuild_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["codebuild.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "motor_reels_codebuild" {
  name               = "${local.motor_reels_nome}-codebuild"
  assume_role_policy = data.aws_iam_policy_document.motor_reels_codebuild_assume_role.json
  tags               = local.tags
}

data "aws_iam_policy_document" "motor_reels_codebuild_permissions" {
  statement {
    actions = [
      "logs:CreateLogGroup",
      "logs:CreateLogStream",
      "logs:PutLogEvents",
    ]
    resources = ["*"]
  }
  statement {
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }
  statement {
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:InitiateLayerUpload",
      "ecr:UploadLayerPart",
      "ecr:CompleteLayerUpload",
      "ecr:PutImage",
      "ecr:BatchGetImage",
    ]
    resources = [aws_ecr_repository.motor_reels.arn]
  }
}

resource "aws_iam_role_policy" "motor_reels_codebuild" {
  name   = "motor-reels-codebuild-permissions"
  role   = aws_iam_role.motor_reels_codebuild.id
  policy = data.aws_iam_policy_document.motor_reels_codebuild_permissions.json
}

resource "aws_codebuild_project" "motor_reels" {
  name          = "${local.motor_reels_nome}-build"
  service_role  = aws_iam_role.motor_reels_codebuild.arn
  build_timeout = 30

  artifacts {
    type = "NO_ARTIFACTS"
  }

  environment {
    compute_type    = "BUILD_GENERAL1_SMALL"
    image           = "aws/codebuild/amazonlinux2-x86_64-standard:5.0"
    type            = "LINUX_CONTAINER"
    privileged_mode = true # necessário para `docker build` dentro do CodeBuild

    environment_variable {
      name  = "ECR_REPO_URL"
      value = aws_ecr_repository.motor_reels.repository_url
    }
    environment_variable {
      name  = "IMAGE_TAG"
      value = var.motor_reels_imagem_tag
    }
  }

  source {
    type            = "GITHUB"
    location        = "https://github.com/bynn3r/eventos-historicos.git"
    buildspec       = "motor-reels/buildspec.yml"
    git_clone_depth = 1
  }

  tags = local.tags
}
