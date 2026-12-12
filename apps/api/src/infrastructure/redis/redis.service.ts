import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { Redis } from 'ioredis'
import { EnvService } from '../../config/env.service.js'

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name)
  public readonly client: Redis

  constructor(env: EnvService) {
    this.client = new Redis(env.get('REDIS_URL'), {
      maxRetriesPerRequest: null,
      lazyConnect: false,
    })

    this.client.on('error', (err) => {
      this.logger.error(`Redis connection error: ${err.message}`)
    })
  }

  async ping(): Promise<boolean> {
    const res = await this.client.ping()
    return res === 'PONG'
  }

  async onModuleDestroy() {
    await this.client.quit()
  }
}
