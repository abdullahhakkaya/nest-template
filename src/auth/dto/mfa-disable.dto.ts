import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class MfaDisableDto {
  @ApiProperty({ example: '123456-or-recovery-code' })
  @IsString()
  codeOrRecovery!: string;
}
