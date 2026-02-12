import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RecaptchaAdapter } from '../../integrations/recaptcha/recaptcha.adapter';
import { RecaptchaSiteVerifyResponse } from './recaptcha.types';

@Injectable()
export class RecaptchaService {
  constructor(
    private readonly configService: ConfigService,
    private readonly recaptchaAdapter: RecaptchaAdapter,
  ) {}

  async verifyStrict(
    token: string,
    expectedAction: string,
    ip?: string,
  ): Promise<boolean> {
    const response = await this.verify(token, ip);
    return this.evaluate(response, expectedAction);
  }

  async verifySoft(
    token: string | undefined,
    expectedAction: string,
    ip?: string,
  ): Promise<boolean> {
    if (!token) {
      return false;
    }

    try {
      const response = await this.verify(token, ip);
      return this.evaluate(response, expectedAction);
    } catch {
      return false;
    }
  }

  private async verify(
    token: string,
    ip?: string,
  ): Promise<RecaptchaSiteVerifyResponse> {
    const response = await this.recaptchaAdapter.verify(token, ip);
    if (!response) {
      throw new Error('recaptcha verification failed');
    }

    return response;
  }

  private evaluate(
    response: RecaptchaSiteVerifyResponse,
    expectedAction: string,
  ): boolean {
    const allowedHostnames = this.configService.get<string[]>(
      'security.recaptcha.allowedHostnames',
      [],
    );

    const challengeTimestamp = response.challenge_ts
      ? new Date(response.challenge_ts)
      : null;

    const challengeFresh =
      challengeTimestamp instanceof Date &&
      !Number.isNaN(challengeTimestamp.getTime()) &&
      Date.now() >= challengeTimestamp.getTime() &&
      Date.now() - challengeTimestamp.getTime() <= 2 * 60 * 1000;

    return (
      response.success &&
      response.action === expectedAction &&
      (allowedHostnames.length > 0
        ? allowedHostnames.includes(response.hostname ?? '')
        : true) &&
      (response.score ?? 0) >= 0.7 &&
      challengeFresh
    );
  }
}
