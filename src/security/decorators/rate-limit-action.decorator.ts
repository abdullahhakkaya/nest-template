import { SetMetadata } from '@nestjs/common';

export enum AuthRateLimitAction {
  LOGIN = 'login',
  FORGOT = 'forgot',
  VERIFY = 'verify',
  SEND = 'send',
  REGISTER = 'register',
}

export const RATE_LIMIT_ACTION_KEY = 'rateLimitAction';
export const RateLimitAction = (
  action: AuthRateLimitAction,
): MethodDecorator & ClassDecorator => SetMetadata(RATE_LIMIT_ACTION_KEY, action);
