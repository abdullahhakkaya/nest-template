import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export interface VerifiedGoogleProfile {
  subject: string;
  email: string;
}

@Injectable()
export class GoogleOauthAdapter {
  private readonly client: OAuth2Client;

  constructor(private readonly configService: ConfigService) {
    this.client = new OAuth2Client(
      this.configService.getOrThrow<string>('security.googleClientId'),
    );
  }

  async verifyIdToken(idToken: string, nonce: string): Promise<VerifiedGoogleProfile | null> {
    try {
      const audience = this.configService.getOrThrow<string>('security.googleClientId');
      const ticket = await this.client.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();

      const allowedIssuers = this.configService.get<string[]>(
        'security.googleAllowedIssuers',
        ['https://accounts.google.com', 'accounts.google.com'],
      );

      const nowSeconds = Math.floor(Date.now() / 1000);
      const issuer = payload?.iss ?? '';

      if (
        !payload?.sub ||
        !payload.email ||
        payload.aud !== audience ||
        !allowedIssuers.includes(issuer) ||
        (payload.exp ?? 0) <= nowSeconds ||
        payload.nonce !== nonce
      ) {
        return null;
      }

      return {
        subject: payload.sub,
        email: payload.email,
      };
    } catch {
      return null;
    }
  }
}
