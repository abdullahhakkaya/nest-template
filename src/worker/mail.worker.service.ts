import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Worker } from 'bullmq';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { MailerService } from '../integrations/mail/mailer.service';
import {
  MAIL_QUEUE_NAME,
  MailJobName,
  MailNewEmailVerifyJobData,
  MailNotifyOldEmailChangeData,
  MailPasswordResetJobData,
  MailVerifyJobData,
} from '../queue/queue.constants';
import { buildRedisConnectionOptions } from '../queue/redis-connection.util';

@Injectable()
export class MailWorkerService implements OnModuleInit, OnModuleDestroy {
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
    private readonly mailerService: MailerService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(
      MAIL_QUEUE_NAME,
      async (job) => this.process(job),
      {
        connection: buildRedisConnectionOptions(this.configService),
        prefix: this.configService.get<string>('bullmq.prefix', 'auth-template'),
        concurrency: 10,
      },
    );

    this.worker.on('completed', (job) => {
      this.logger.log(
        {
          event: 'worker.job.completed',
          jobId: job.id,
          name: job.name,
        },
        'MailWorkerService',
      );
    });

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        {
          event: 'worker.job.failed',
          jobId: job?.id,
          name: job?.name,
          error: error.message,
        },
        error.stack,
        'MailWorkerService',
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }

  private async process(job: Job): Promise<void> {
    switch (job.name as MailJobName) {
      case MailJobName.MAIL_SEND_EMAIL_VERIFY:
        await this.handleEmailVerify(job.data as MailVerifyJobData);
        return;
      case MailJobName.MAIL_SEND_PASSWORD_RESET:
        await this.handlePasswordReset(job.data as MailPasswordResetJobData);
        return;
      case MailJobName.MAIL_SEND_NEW_EMAIL_VERIFY:
        await this.handleNewEmailVerify(job.data as MailNewEmailVerifyJobData);
        return;
      case MailJobName.MAIL_NOTIFY_OLD_EMAIL_CHANGE:
        await this.handleOldEmailNotification(job.data as MailNotifyOldEmailChangeData);
        return;
      default:
        this.logger.warn(`Unknown mail job: ${job.name}`, 'MailWorkerService');
    }
  }

  private async handleEmailVerify(data: MailVerifyJobData): Promise<void> {
    await this.mailerService.send({
      to: data.to,
      subject: 'Verify your email',
      text: `Use this token to verify your email: ${data.token}`,
      correlationId: data.correlationId,
    });
  }

  private async handlePasswordReset(data: MailPasswordResetJobData): Promise<void> {
    await this.mailerService.send({
      to: data.to,
      subject: 'Reset your password',
      text: `Use this token to reset your password: ${data.token}`,
      correlationId: data.correlationId,
    });
  }

  private async handleNewEmailVerify(data: MailNewEmailVerifyJobData): Promise<void> {
    await this.mailerService.send({
      to: data.to,
      subject: 'Verify your new email',
      text: `Use this token to confirm your new email: ${data.token}`,
      correlationId: data.correlationId,
    });
  }

  private async handleOldEmailNotification(
    data: MailNotifyOldEmailChangeData,
  ): Promise<void> {
    await this.mailerService.send({
      to: data.to,
      subject: 'Email changed',
      text: `Your account email was changed to: ${data.newEmail}`,
      correlationId: data.correlationId,
    });
  }
}
