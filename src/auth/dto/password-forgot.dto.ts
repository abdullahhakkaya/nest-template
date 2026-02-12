import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class PasswordForgotDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;
}
