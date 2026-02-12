import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { sign, verify } from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { AppError, AppErrorCode } from '../../common/errors/app-error';
import { AuthJwtPayload } from './jwt.types';

@Injectable()
export class JwtSecurityService {
  private readonly privateKey: Buffer;
  private readonly publicKey: Buffer;
  private readonly kid: string;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly accessTtl: SignOptions['expiresIn'];

  constructor(private readonly configService: ConfigService) {
    this.privateKey = this.loadKey('security.jwtPrivateKeyPath');
    this.publicKey = this.loadKey('security.jwtPublicKeyPath');
    this.kid = this.configService.getOrThrow<string>('security.jwtKid');
    this.issuer = this.configService.get<string>('security.jwtIssuer', 'auth-template');
    this.audience = this.configService.get<string>('security.jwtAudience', 'auth-template-client');
    this.accessTtl = this.configService.get<SignOptions['expiresIn']>(
      'security.jwtAccessTtl',
      '15m',
    );
  }

  signAccessToken(payload: Pick<AuthJwtPayload, 'sub' | 'tv' | 'role'>): string {
    return sign(payload, this.privateKey, {
      algorithm: 'RS256',
      keyid: this.kid,
      issuer: this.issuer,
      audience: this.audience,
      expiresIn: this.accessTtl,
    });
  }

  verifyAccessToken(token: string): AuthJwtPayload {
    const decoded = verify(token, this.publicKey, {
      algorithms: ['RS256'],
      issuer: this.issuer,
      audience: this.audience,
    });

    if (
      typeof decoded !== 'object' ||
      !decoded ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.tv !== 'number'
    ) {
      throw new AppError(AppErrorCode.AUTH_REQUIRED, 'Invalid token payload', 401);
    }

    return decoded as AuthJwtPayload;
  }

  private loadKey(configPath: string): Buffer {
    const filePath = this.configService.getOrThrow<string>(configPath);

    try {
      return readFileSync(filePath);
    } catch {
      throw new AppError(
        AppErrorCode.INTERNAL,
        `Cannot load JWT key file at ${filePath}`,
        500,
      );
    }
  }
}
