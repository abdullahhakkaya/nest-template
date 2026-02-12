import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { Repository } from 'typeorm';
import { AuditAction, AuditLogEntity } from '../database/entities/audit-log.entity';
import { RequestContextService } from '../common/context/request-context.service';

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditRepository: Repository<AuditLogEntity>,
    private readonly requestContext: RequestContextService,
  ) {}

  async log(
    action: AuditAction,
    success: boolean,
    req?: Request,
    options?: {
      userId?: string | null;
      meta?: Record<string, any>;
    },
  ): Promise<void> {
    const correlationId =
      this.requestContext.getCorrelationId() ?? req?.correlationId ?? null;

    await this.auditRepository
      .createQueryBuilder()
      .insert()
      .into(AuditLogEntity)
      .values({
        userId: options?.userId ?? req?.user?.id ?? null,
        action,
        success,
        correlationId: correlationId ?? '00000000-0000-0000-0000-000000000000',
        ip: req?.clientIp ?? this.requestContext.getIp() ?? null,
        userAgent: req?.header('user-agent') ?? null,
        meta: {
          ...(options?.meta ?? {}),
          ...(req?.auditMeta ?? {}),
        },
        createdAt: new Date(),
      })
      .execute();
  }
}
