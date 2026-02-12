import { Global, Module } from '@nestjs/common';
import { RequestContextService } from '../context/request-context.service';
import { AppLoggerService } from './app-logger.service';

@Global()
@Module({
  providers: [RequestContextService, AppLoggerService],
  exports: [RequestContextService, AppLoggerService],
})
export class LoggerModule {}
