import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PrismaService } from '../infrastructure/database/prisma.service.js';
import { RedisService } from '../infrastructure/redis/redis.service.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Checks live connectivity with NeonDB and Redis' })
  @ApiOkResponse({
    description: 'All services healthy',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        db: { type: 'string', example: 'up' },
        redis: { type: 'string', example: 'up' },
        timestamp: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'Database or Redis unavailable' })
  async check() {
    let dbUp = false;
    let redisUp = false;

    try {
      dbUp = await this.prisma.ping();
    } catch {
      dbUp = false;
    }

    try {
      redisUp = await this.redis.ping();
    } catch {
      redisUp = false;
    }

    const payload = {
      status: dbUp && redisUp ? 'ok' : 'degraded',
      db: dbUp ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    };

    if (!dbUp || !redisUp) {
      throw new ServiceUnavailableException(payload);
    }

    return payload;
  }
}
