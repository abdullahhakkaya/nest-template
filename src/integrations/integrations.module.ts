import { Global, Module } from '@nestjs/common';
import { HttpClientService } from './http/http-client.service';
import { RecaptchaAdapter } from './recaptcha/recaptcha.adapter';
import { GoogleOauthAdapter } from './google/google-oauth.adapter';
import { MailerService } from './mail/mailer.service';

@Global()
@Module({
  providers: [HttpClientService, RecaptchaAdapter, GoogleOauthAdapter, MailerService],
  exports: [HttpClientService, RecaptchaAdapter, GoogleOauthAdapter, MailerService],
})
export class IntegrationsModule {}
