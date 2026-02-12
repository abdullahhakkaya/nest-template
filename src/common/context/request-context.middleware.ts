import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { RequestContextService } from './request-context.service';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    private readonly requestContextService: RequestContextService,
    private readonly configService: ConfigService,
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const trustProxy = this.configService.get<boolean>('app.trustProxy', false);
    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0]?.trim();

    const ip = trustProxy && forwardedIp ? forwardedIp : req.socket.remoteAddress;
    const correlationId =
      req.header('x-correlation-id')?.trim() || randomUUID();

    req.correlationId = correlationId;
    req.clientIp = ip;
    res.setHeader('x-correlation-id', correlationId);

    this.requestContextService.run({ correlationId, ip }, () => next());
  }
}
