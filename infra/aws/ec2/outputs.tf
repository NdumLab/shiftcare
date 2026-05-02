output "instance_id" {
  value = aws_instance.app.id
}

output "public_ip" {
  value = var.create_eip ? aws_eip.app[0].public_ip : aws_instance.app.public_ip
}

output "public_dns" {
  value = aws_instance.app.public_dns
}

output "security_group_id" {
  value = aws_security_group.app.id
}

output "ssh_user" {
  value = "ubuntu"
}

output "ssh_command" {
  value = "ssh ubuntu@${var.create_eip ? aws_eip.app[0].public_ip : aws_instance.app.public_ip}"
}
