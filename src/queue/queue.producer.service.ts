import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import {
  MAIL_QUEUE_NAME,
  MailJobName,
  MailNewEmailVerifyJobData,
  MailNotifyOldEmailChangeData,
  MailPasswordResetJobData,
  MailVerifyJobData,
} from './queue.constants';
import { buildRedisConnectionOptions } from './redis-connection.util';

@Injectable()
export class QueueProducerService implements OnModuleDestroy {
  private readonly mailQueue: Queue;

  constructor(private readonly configService: ConfigService) {
    this.mailQueue = new Queue(MAIL_QUEUE_NAME, {
      connection: buildRedisConnectionOptions(this.configService),
      prefix: this.configService.get<string>('bullmq.prefix', 'auth-template'),
      defaultJobOptions: {
        removeOnComplete: 1000,
        removeOnFail: 1000,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    });
  }

  async addEmailVerify(data: MailVerifyJobData): Promise<void> {
    await this.mailQueue.add(MailJobName.MAIL_SEND_EMAIL_VERIFY, data);
  }

  async addPasswordReset(data: MailPasswordResetJobData): Promise<void> {
    await this.mailQueue.add(MailJobName.MAIL_SEND_PASSWORD_RESET, data);
  }

  async addNewEmailVerify(data: MailNewEmailVerifyJobData): Promise<void> {
    await this.mailQueue.add(MailJobName.MAIL_SEND_NEW_EMAIL_VERIFY, data);
  }

  async addNotifyOldEmailChange(data: MailNotifyOldEmailChangeData): Promise<void> {
    await this.mailQueue.add(MailJobName.MAIL_NOTIFY_OLD_EMAIL_CHANGE, data);
  }

  async onModuleDestroy(): Promise<void> {
    await this.mailQueue.close();
  }
}
