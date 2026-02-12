import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpClientService } from '../http/http-client.service';
import { RecaptchaSiteVerifyResponse } from '../../security/recaptcha/recaptcha.types';

@Injectable()
export class RecaptchaAdapter {
  constructor(
    private readonly configService: ConfigService,
    private readonly httpClient: HttpClientService,
  ) {}

  async verify(token: string, ip?: string): Promise<RecaptchaSiteVerifyResponse | null> {
    const secret = this.configService.getOrThrow<string>('security.recaptcha.secret');

    const result = await this.httpClient.postForm(
      'https://www.google.com/recaptcha/api/siteverify',
      {
        secret,
        response: token,
        remoteip: ip ?? '',
      },
    );

    if (!result.ok || typeof result.data !== 'object' || !result.data) {
      return null;
    }

    return result.data as RecaptchaSiteVerifyResponse;
  }
}
