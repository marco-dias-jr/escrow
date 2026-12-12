import { scryptSync, timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard.js';
import { JwtService } from './jwt.service.js';

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  return derived.length === stored.length && timingSafeEqual(derived, stored);
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('login')
  @ApiOperation({ summary: 'Authenticate B2B user with email and password' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', example: 'client@escrow.com' },
        password: { type: 'string', example: '123456' },
      },
    },
  })
  async login(@Body() body: unknown) {
    const parsed = loginSchema.parse(body);

    const user = await this.prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const role = user.role as 'CLIENT' | 'PROVIDER' | 'MEDIATOR';
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
      },
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Return current authenticated B2B actor' })
  me(@Req() req: AuthenticatedRequest) {
    return req.user;
  }
}
