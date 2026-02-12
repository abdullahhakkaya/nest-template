import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class OauthGoogleDto {
  @ApiProperty()
  @IsString()
  idToken!: string;

  @ApiProperty()
  @IsString()
  nonce!: string;
}
