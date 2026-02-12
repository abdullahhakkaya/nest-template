import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config.module';
import { LoggerModule } from '../common/logger/logger.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { MailWorkerService } from './mail.worker.service';

@Module({
  imports: [AppConfigModule, LoggerModule, IntegrationsModule],
  providers: [MailWorkerService],
})
export class WorkerModule {}
