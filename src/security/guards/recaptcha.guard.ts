import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import {
  RECAPTCHA_ACTION_KEY,
  RECAPTCHA_FAIL_MESSAGE_KEY,
} from '../decorators/recaptcha-action.decorator';
import { RecaptchaService } from '../recaptcha/recaptcha.service';

@Injectable()
export class RecaptchaGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly recaptchaService: RecaptchaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const token = req.header('x-recaptcha-token');
    const failMessage =
      this.reflector.getAllAndOverride<string>(RECAPTCHA_FAIL_MESSAGE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'Invalid request';

    if (!token) {
      this.fail(req, failMessage);
    }

    const expectedAction =
      this.reflector.getAllAndOverride<string>(RECAPTCHA_ACTION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? this.inferAction(req.path);
    const valid = await this.recaptchaService.verifySoft(
      token as string,
      expectedAction,
      req.clientIp,
    );
    if (!valid) {
      this.fail(req, failMessage);
    }

    return true;
  }

  private fail(req: Request, message: string): never {
    req.auditMeta = {
      ...(req.auditMeta ?? {}),
      recaptcha_failed: true,
    };

    throw new BadRequestException(message);
  }

  private inferAction(path: string): string {
    const segments = path.split('/').filter(Boolean);
    return segments[segments.length - 1] ?? 'unknown';
  }
}
