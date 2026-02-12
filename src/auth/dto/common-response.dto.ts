import { ApiProperty } from '@nestjs/swagger';

export class OkResponseDto {
  @ApiProperty({ example: 'OK' })
  message!: 'OK';
}

export class AccessTokenResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ example: 600 })
  expiresInSeconds!: number;
}

export class MeResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ enum: ['ADMIN', 'BUYER'] })
  role!: string;

  @ApiProperty({ enum: ['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DELETED'] })
  status!: string;

  @ApiProperty()
  mfaEnabled!: boolean;
}

export class TotpSetupResponseDto {
  @ApiProperty()
  otpauthUrl!: string;

  @ApiProperty({ description: 'QR image data URL' })
  qrData!: string;
}
