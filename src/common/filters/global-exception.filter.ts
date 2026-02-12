import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AppError, AppErrorCode } from '../errors/app-error';
import { AppLoggerService } from '../logger/app-logger.service';
import { RequestContextService } from '../context/request-context.service';

@Injectable()
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logger: AppLoggerService,
    private readonly requestContext: RequestContextService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    const isAppError = exception instanceof AppError;
    const isHttpException = exception instanceof HttpException;
    const statusCode = isAppError
      ? exception.statusCode
      : isHttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = this.resolveMessage(exception, statusCode);
    const correlationId = this.requestContext.getCorrelationId();

    this.logger.error(
      {
        errorType: isAppError
          ? 'AppError'
          : isHttpException
            ? 'HttpException'
            : 'UnhandledError',
        appErrorCode: isAppError ? exception.code : undefined,
        message: (exception as Error)?.message,
      },
      (exception as Error)?.stack,
      'GlobalExceptionFilter',
    );

    res.status(statusCode).json({
      statusCode,
      message,
      correlationId,
      path: req.url,
      timestamp: new Date().toISOString(),
    });
  }

  private resolveMessage(exception: unknown, statusCode: number): string {
    if (exception instanceof AppError) {
      return this.mapMessage(statusCode, exception.code);
    }

    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : typeof response === 'object' &&
              response &&
              'message' in response &&
              typeof (response as { message?: unknown }).message === 'string'
            ? (response as { message: string }).message
            : undefined;

      if (
        message &&
        ['Invalid request', 'Invalid credentials', 'Invalid token'].includes(message)
      ) {
        return message;
      }
    }

    return this.mapMessage(statusCode);
  }

  private mapMessage(statusCode: number, code?: AppErrorCode): string {
    if (code === AppErrorCode.INVALID_CREDENTIALS) {
      return 'Invalid credentials';
    }

    if (code === AppErrorCode.INVALID_TOKEN) {
      return 'Invalid token';
    }

    if (code === AppErrorCode.INVALID_REQUEST) {
      return 'Invalid request';
    }

    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'Invalid request';
      case HttpStatus.UNAUTHORIZED:
        return 'Authentication required.';
      case HttpStatus.FORBIDDEN:
        return 'You do not have access to this resource.';
      case HttpStatus.NOT_FOUND:
        return 'Requested resource was not found.';
      case HttpStatus.CONFLICT:
        return 'Request conflicts with current resource state.';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too many requests.';
      default:
        return 'An error occurred';
    }
  }
}
