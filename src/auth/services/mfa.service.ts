import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';

@Injectable()
export class MfaService {
  private readonly encryptionKey: Buffer;
  private readonly issuer: string;

  constructor(private readonly configService: ConfigService) {
    const rawKey = this.configService.getOrThrow<string>('security.mfaEncryptionKey');
    this.encryptionKey = Buffer.from(rawKey, 'utf8').subarray(0, 32);
    this.issuer = this.configService.get<string>('security.totpIssuer', 'AuthTemplate');
  }

  async buildSetup(email: string): Promise<{
    secret: string;
    otpauthUrl: string;
    qrData: string;
  }> {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(email, this.issuer, secret);
    const qrData = await QRCode.toDataURL(otpauthUrl);

    return { secret, otpauthUrl, qrData };
  }

  verifyCode(secret: string, code: string): boolean {
    return authenticator.verify({ token: code, secret });
  }

  encryptSecret(secret: string): {
    ciphertext: Buffer;
    iv: Buffer;
    tag: Buffer;
  } {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return { ciphertext, iv, tag };
  }

  decryptSecret(ciphertext: Buffer, iv: Buffer, tag: Buffer): string {
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  }
}
