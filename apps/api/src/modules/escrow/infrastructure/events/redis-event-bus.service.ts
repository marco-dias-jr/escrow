import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../../infrastructure/redis/redis.service.js';

@Injectable()
export class RedisEventBusService {
  private readonly logger = new Logger(RedisEventBusService.name);
  private static readonly EVENTS_CHANNEL = 'escrow:events';
  private static readonly DASHBOARD_CACHE_KEY = 'escrow:dashboard:summary';

  constructor(private readonly redis: RedisService) {}

  async publish(event: {
    type: string;
    contractId: string;
    payload?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.redis.client.publish(
        RedisEventBusService.EVENTS_CHANNEL,
        JSON.stringify({ ...event, occurredAt: new Date().toISOString() }),
      );
      await this.redis.client.del(RedisEventBusService.DASHBOARD_CACHE_KEY);
    } catch (err) {
      this.logger.warn(
        `Redis publish/invalidate skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async getCachedDashboard<T>(): Promise<T | null> {
    try {
      const raw = await this.redis.client.get(
        RedisEventBusService.DASHBOARD_CACHE_KEY,
      );
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async setCachedDashboard(data: unknown, ttlSeconds = 20): Promise<void> {
    try {
      await this.redis.client.set(
        RedisEventBusService.DASHBOARD_CACHE_KEY,
        JSON.stringify(data),
        'EX',
        ttlSeconds,
      );
    } catch {
      // non-fatal
    }
  }
}
