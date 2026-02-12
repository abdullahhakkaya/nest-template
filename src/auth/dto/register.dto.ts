import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';
import { IsStrongPasswordPolicy } from '../../security/password/password-policy';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass1!' })
  @IsString()
  @IsStrongPasswordPolicy()
  password!: string;
}
