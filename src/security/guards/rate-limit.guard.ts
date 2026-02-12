import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import {
  AuthRateLimitAction,
  RATE_LIMIT_ACTION_KEY,
} from '../decorators/rate-limit-action.decorator';
import { RedisRateLimiterService } from '../rate-limit/redis-rate-limiter.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RedisRateLimiterService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const action =
      this.reflector.getAllAndOverride<AuthRateLimitAction>(
        RATE_LIMIT_ACTION_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? this.inferAction(req.path);

    if (!action) {
      return true;
    }

    const ip = req.clientIp ?? req.ip ?? 'unknown';

    if (action === AuthRateLimitAction.LOGIN) {
      await this.ensureAllowed(`rl:login:ip:${ip}`, 5, 60);

      const identifier = this.extractUserIdentifier(req);
      if (identifier) {
        await this.ensureAllowed(`rl:login:user:${identifier}`, 5, 15 * 60);
      }

      return true;
    }

    if (
      action === AuthRateLimitAction.FORGOT ||
      action === AuthRateLimitAction.VERIFY ||
      action === AuthRateLimitAction.SEND
    ) {
      await this.ensureAllowed(`rl:${action}:ip:${ip}`, 3, 5 * 60);
      return true;
    }

    if (action === AuthRateLimitAction.REGISTER) {
      await this.ensureAllowed(`rl:register:ip:${ip}`, 3, 30 * 60);
    }

    return true;
  }

  private async ensureAllowed(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<void> {
    const result = await this.limiter.consume(key, limit, windowSeconds);

    if (!result.allowed) {
      throw new HttpException('Too many requests.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private extractUserIdentifier(req: Request): string | null {
    const body = req.body as Record<string, unknown> | undefined;

    if (!body) {
      return null;
    }

    const raw = body.email ?? body.username ?? body.login;

    if (typeof raw !== 'string') {
      return null;
    }

    return raw.trim().toLowerCase() || null;
  }

  private inferAction(path: string): AuthRateLimitAction | null {
    if (path.includes('login')) {
      return AuthRateLimitAction.LOGIN;
    }

    if (path.includes('register')) {
      return AuthRateLimitAction.REGISTER;
    }

    if (path.includes('forgot')) {
      return AuthRateLimitAction.FORGOT;
    }

    if (path.includes('verify')) {
      return AuthRateLimitAction.VERIFY;
    }

    if (path.includes('send')) {
      return AuthRateLimitAction.SEND;
    }

    return null;
  }
}
