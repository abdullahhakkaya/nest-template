import { SetMetadata } from '@nestjs/common';

export const RECAPTCHA_ACTION_KEY = 'recaptchaAction';
export const RECAPTCHA_FAIL_MESSAGE_KEY = 'recaptchaFailureMessage';
export const RecaptchaAction = (
  action: string,
): MethodDecorator & ClassDecorator => SetMetadata(RECAPTCHA_ACTION_KEY, action);

export const RecaptchaFailureMessage = (
  message: string,
): MethodDecorator & ClassDecorator =>
  SetMetadata(RECAPTCHA_FAIL_MESSAGE_KEY, message);
