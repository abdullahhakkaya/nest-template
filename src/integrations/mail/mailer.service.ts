import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { AppLoggerService } from '../../common/logger/app-logger.service';

@Injectable()
export class MailerService implements OnModuleDestroy {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('smtp.host'),
      port: this.configService.getOrThrow<number>('smtp.port'),
      secure: this.configService.get<boolean>('smtp.secure', false),
      auth: this.configService.get<string>('smtp.user')
        ? {
            user: this.configService.get<string>('smtp.user'),
            pass: this.configService.get<string>('smtp.pass'),
          }
        : undefined,
    });

    this.from = this.configService.getOrThrow<string>('smtp.from');
  }

  async send(options: {
    to: string;
    subject: string;
    text: string;
    correlationId?: string;
  }): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
    });

    this.logger.log(
      {
        event: 'mail.sent',
        to: this.maskEmail(options.to),
        subject: options.subject,
        correlationId: options.correlationId,
      },
      'MailerService',
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.transporter.close();
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) {
      return '***';
    }

    const left = local.slice(0, 1);
    return `${left}***@${domain}`;
  }
}
