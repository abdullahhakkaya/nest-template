import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppLoggerService } from './common/logger/app-logger.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const configService = app.get(ConfigService);
  const logger = app.get(AppLoggerService);

  app.useLogger(logger);

  const trustProxy = configService.get<boolean>('app.trustProxy', false);
  if (trustProxy) {
    const httpAdapter = app.getHttpAdapter();
    const instance = httpAdapter.getInstance();
    instance.set('trust proxy', 1);
  }

  const allowedOrigins = configService.get<string[]>('app.allowedOrigins', []);

  app.use(helmet());

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Auth Template API')
    .setDescription(
      'Auth foundation API docs. Use Bearer for access tokens. Refresh tokens are cookie-based (httpOnly `__Host-rt`) and should never be sent in JSON payloads.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Send access token as: Bearer <token>',
      },
      'access-token',
    )
    .addCookieAuth('__Host-rt', {
      type: 'apiKey',
      in: 'cookie',
      description: 'Refresh token cookie (httpOnly, Secure, SameSite=Strict, Path=/)',
    })
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  document.components = document.components ?? {};
  document.components.schemas = {
    ...(document.components.schemas ?? {}),
    GenericErrorResponse: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 400 },
        message: { type: 'string', example: 'Invalid request' },
        correlationId: { type: 'string', format: 'uuid' },
        path: { type: 'string', example: '/auth/login' },
        timestamp: { type: 'string', format: 'date-time' },
      },
      required: ['statusCode', 'message', 'timestamp'],
    },
  };
  for (const pathItem of Object.values(document.paths as Record<string, any>)) {
    for (const operation of Object.values(pathItem ?? {}) as any[]) {
      if (!operation || typeof operation !== 'object') {
        continue;
      }

      operation.responses = operation.responses ?? {};
      for (const status of ['400', '401', '403', '429', '500']) {
        operation.responses[status] = operation.responses[status] ?? {
          description: 'Generic error response',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/GenericErrorResponse' },
            },
          },
        };
      }
    }
  }
  SwaggerModule.setup('docs', app, document);

  const port = configService.get<number>('app.port', 3000);
  await app.listen(port);

  logger.log(`API started on port ${port}`, 'Bootstrap');
}

void bootstrap();
