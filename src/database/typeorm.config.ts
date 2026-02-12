import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { DATABASE_ENTITIES } from './entities';

export function buildTypeOrmOptions(
  configService: ConfigService,
): TypeOrmModuleOptions {
  const sslEnabled = configService.get<boolean>('database.ssl', false);
  const sslRejectUnauthorized = configService.get<boolean>(
    'database.sslRejectUnauthorized',
    false,
  );

  return {
    type: 'postgres',
    url: configService.getOrThrow<string>('database.url'),
    entities: DATABASE_ENTITIES,
    migrations: [`${__dirname}/migrations/*{.ts,.js}`],
    synchronize: false,
    logging: configService.get<boolean>('database.logging', false),
    extra: {
      max: configService.get<number>('database.maxConnections', 20),
    },
    ssl: sslEnabled ? { rejectUnauthorized: sslRejectUnauthorized } : false,
  };
}

export function buildDataSourceOptions(
  configService: ConfigService,
): DataSourceOptions {
  return buildTypeOrmOptions(configService) as DataSourceOptions;
}
