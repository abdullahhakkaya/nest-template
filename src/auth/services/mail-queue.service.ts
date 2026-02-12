import { Injectable } from '@nestjs/common';
import { RequestContextService } from '../../common/context/request-context.service';
import { QueueProducerService } from '../../queue/queue.producer.service';

@Injectable()
export class MailQueueService {
  constructor(
    private readonly queueProducer: QueueProducerService,
    private readonly requestContext: RequestContextService,
  ) {}

  async enqueueEmailVerify(email: string, token: string): Promise<void> {
    await this.queueProducer.addEmailVerify({
      to: email,
      token,
      correlationId: this.requestContext.getCorrelationId(),
    });
  }

  async enqueuePasswordReset(email: string, token: string): Promise<void> {
    await this.queueProducer.addPasswordReset({
      to: email,
      token,
      correlationId: this.requestContext.getCorrelationId(),
    });
  }

  async enqueueNewEmailVerify(email: string, token: string): Promise<void> {
    await this.queueProducer.addNewEmailVerify({
      to: email,
      token,
      correlationId: this.requestContext.getCorrelationId(),
    });
  }

  async enqueueOldEmailChangeNotification(
    oldEmail: string,
    newEmail: string,
  ): Promise<void> {
    await this.queueProducer.addNotifyOldEmailChange({
      to: oldEmail,
      newEmail,
      correlationId: this.requestContext.getCorrelationId(),
    });
  }
}
