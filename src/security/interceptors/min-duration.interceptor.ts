import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Observable, from } from 'rxjs';
import { lastValueFrom } from 'rxjs';
import { MIN_DURATION_KEY } from '../decorators/min-duration.decorator';
import { DelayService } from './delay.service';

@Injectable()
export class MinDurationInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    private readonly delayService: DelayService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const enabled = this.reflector.getAllAndOverride<boolean>(MIN_DURATION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!enabled) {
      return next.handle();
    }

    const minDurationMs = this.configService.get<number>(
      'security.minRequestDurationMs',
      1000,
    );

    const startAt = Date.now();

    const work = async (): Promise<unknown> => {
      const result = await lastValueFrom(next.handle());
      const elapsed = Date.now() - startAt;
      const remaining = Math.max(minDurationMs - elapsed, 0);

      await this.delayService.sleep(remaining);

      return result;
    };

    return from(work());
  }
}
