variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

variable "dynamodb_table" {
  description = "DynamoDB table name (reaproveita a tabela de notícias para o estado de rotação)"
  type        = string
  default     = "eventos-historicos-noticias"
}

variable "lambda_zip_path" {
  description = "Path to the Lambda deployment zip"
  type        = string
  default     = "../../instagram-lambda/function.zip"
}

variable "site_url" {
  description = "URL base do site, usada para montar links de imagem absolutos"
  type        = string
  default     = "https://eventoshistoricos.com.br"
}

variable "instagram_token_param" {
  description = "Nome do parâmetro SSM (SecureString) com o access token do Instagram"
  type        = string
  default     = "eventos-historicos-instagram-access-token"
}

variable "ig_user_id" {
  description = "ID da conta profissional do Instagram (Instagram Business Account ID), usado nas chamadas à Graph API. Confirmar antes do primeiro deploy."
  type        = string
}

variable "schedule_expression" {
  description = "EventBridge Scheduler cron expression (4x/dia ou mais)"
  type        = string
  default     = "cron(0 8,12,16,20 * * ? *)"
}

variable "schedule_timezone" {
  description = "Timezone do cron do Scheduler"
  type        = string
  default     = "America/Sao_Paulo"
}
