import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class TokenDto {
  @ApiProperty({ example: 'plain-token-value' })
  @IsString()
  @MinLength(10)
  token!: string;
}
