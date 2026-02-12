import { CallHandler, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { of } from 'rxjs';
import { DelayService } from '../../../src/security/interceptors/delay.service';
import { MinDurationInterceptor } from '../../../src/security/interceptors/min-duration.interceptor';

describe('MinDurationInterceptor', () => {
  it('sleeps for remaining duration when enabled', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector;

    const configService = {
      get: jest.fn().mockReturnValue(1000),
    } as unknown as ConfigService;

    const delayService = {
      sleep: jest.fn().mockResolvedValue(undefined),
    } as unknown as DelayService;

    const interceptor = new MinDurationInterceptor(
      reflector,
      configService,
      delayService,
    );

    const next: CallHandler = {
      handle: () => of({ ok: true }),
    };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as unknown as ExecutionContext;

    await new Promise<void>((resolve, reject) => {
      interceptor.intercept(context, next).subscribe({
        next: () => {
          expect(delayService.sleep).toHaveBeenCalledTimes(1);
          resolve();
        },
        error: reject,
      });
    });
  });
});
