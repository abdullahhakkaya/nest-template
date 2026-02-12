import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IsEmail, IsString } from 'class-validator';
import { RequestContextMiddleware } from '../../src/common/context/request-context.middleware';
import { RequestContextService } from '../../src/common/context/request-context.service';
import { GlobalExceptionFilter } from '../../src/common/filters/global-exception.filter';
import { AppLoggerService } from '../../src/common/logger/app-logger.service';

class ValidateDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

describe('HTTP Pipeline Integration-E2E', () => {
  it('request context middleware sets correlation id and ip', () => {
    const requestContext = new RequestContextService();
    const configService = {
      get: jest.fn((key: string, defaultValue?: unknown) => {
        if (key === 'app.trustProxy') {
          return false;
        }
        return defaultValue;
      }),
    } as unknown as ConfigService;

    const middleware = new RequestContextMiddleware(requestContext, configService);

    const req = {
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
      header: jest.fn(() => undefined),
    } as any;
    const res = {
      setHeader: jest.fn(),
    } as any;
    const next = jest.fn();

    middleware.use(req, res, next);

    expect(typeof req.correlationId).toBe('string');
    expect(req.clientIp).toBe('127.0.0.1');
    expect(res.setHeader).toHaveBeenCalledWith('x-correlation-id', req.correlationId);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('validation pipe enforces whitelist and forbidNonWhitelisted', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { email: 'bad-email', password: 'x', unknown: 'field' },
        { type: 'body', metatype: ValidateDto } as any,
      ),
    ).rejects.toBeDefined();
  });

  it('global exception filter maps internal errors to generic response', () => {
    const requestContext = new RequestContextService();
    const logger = {
      error: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
      verbose: jest.fn(),
    } as unknown as AppLoggerService;
    const filter = new GlobalExceptionFilter(logger, requestContext);

    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const req = { url: '/e2e/error' };
    const res = { status };

    requestContext.run(
      { correlationId: '11111111-1111-4111-8111-111111111111', ip: '127.0.0.1' },
      () => {
        const host = {
          switchToHttp: () => ({
            getRequest: () => req,
            getResponse: () => res,
          }),
        } as any;

        filter.catch(new Error('internal detail'), host);
      },
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'An error occurred',
        correlationId: '11111111-1111-4111-8111-111111111111',
      }),
    );
  });
});
