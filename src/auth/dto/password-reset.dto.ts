import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { IsStrongPasswordPolicy } from '../../security/password/password-policy';

export class PasswordResetDto {
  @ApiProperty({ example: 'plain-token-value' })
  @IsString()
  token!: string;

  @ApiProperty({ example: 'NewStrongPass1!' })
  @IsString()
  @IsStrongPasswordPolicy()
  newPassword!: string;
}
