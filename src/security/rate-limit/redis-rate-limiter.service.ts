import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { buildRedisConnectionOptions } from '../../queue/redis-connection.util';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

@Injectable()
export class RedisRateLimiterService implements OnModuleDestroy {
  private readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    this.client = new Redis({
      ...buildRedisConnectionOptions(this.configService),
      lazyConnect: false,
      maxRetriesPerRequest: 1,
    });
  }

  async consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const ttlMs = windowSeconds * 1000;

    const [countRaw, pttlRaw] = (await this.client.eval(
      `
      local current = redis.call('INCR', KEYS[1])
      if current == 1 then
        redis.call('PEXPIRE', KEYS[1], ARGV[1])
      end
      local ttl = redis.call('PTTL', KEYS[1])
      return {current, ttl}
      `,
      1,
      key,
      ttlMs,
    )) as [number, number];

    const count = Number(countRaw);
    const pttl = Math.max(Number(pttlRaw), 0);

    return {
      allowed: count <= limit,
      remaining: Math.max(limit - count, 0),
      retryAfterSeconds: Math.ceil(pttl / 1000),
    };
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }
}
