import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker/worker.module';
import { AppLoggerService } from './common/logger/app-logger.service';

async function bootstrapWorker(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true,
  });

  const logger = app.get(AppLoggerService);
  app.useLogger(logger);
  app.enableShutdownHooks();

  logger.log('Worker started', 'WorkerBootstrap');
}

void bootstrapWorker();
