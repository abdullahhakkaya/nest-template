import { ConfigService } from '@nestjs/config';
import { config as dotenvConfig } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm.config';
import { validateEnv } from '../config/env.validation';

dotenvConfig();

const validatedEnv = validateEnv(process.env);
const configService = new ConfigService({
  app: {
    trustProxy: validatedEnv.TRUST_PROXY,
  },
  database: {
    url: validatedEnv.DATABASE_URL,
    ssl: validatedEnv.DATABASE_SSL,
    sslRejectUnauthorized: validatedEnv.DATABASE_SSL_REJECT_UNAUTHORIZED,
    logging: validatedEnv.DATABASE_LOGGING,
    maxConnections: validatedEnv.DATABASE_MAX_CONNECTIONS,
  },
});

export default new DataSource(buildDataSourceOptions(configService));
