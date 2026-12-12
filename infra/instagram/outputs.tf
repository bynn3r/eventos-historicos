output "function_arn" {
  description = "Lambda function ARN"
  value       = aws_lambda_function.instagram.arn
}

output "scheduler_name" {
  description = "EventBridge Scheduler name"
  value       = aws_scheduler_schedule.publish.name
}
