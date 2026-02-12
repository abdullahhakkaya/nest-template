import { ConfigService } from '@nestjs/config';

export interface RedisConnectionOptions {
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  tls?: Record<string, never>;
}

export function buildRedisConnectionOptions(
  configService: ConfigService,
): RedisConnectionOptions {
  const redisUrl = configService.get<string>('redis.url');
  const redisTls = configService.get<boolean>('redis.tls', false);

  if (redisUrl) {
    const parsed = new URL(redisUrl);
    const tls = redisTls || parsed.protocol === 'rediss:' ? {} : undefined;

    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 6379,
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      tls,
    };
  }

  return {
    host: configService.getOrThrow<string>('redis.host'),
    port: configService.get<number>('redis.port', 6379),
    username: configService.get<string>('redis.username'),
    password: configService.get<string>('redis.password'),
    tls: redisTls ? {} : undefined,
  };
}
