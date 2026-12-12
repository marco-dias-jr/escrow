import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { EnvService } from '../../config/env.service.js';

export interface JwtPayload {
  sub: string;
  email: string;
  role: 'CLIENT' | 'PROVIDER' | 'MEDIATOR';
  iat: number;
  exp: number;
}

@Injectable()
export class JwtService {
  constructor(private readonly env: EnvService) {}

  sign(
    payload: Omit<JwtPayload, 'iat' | 'exp'>,
    expiresInSeconds = 86_400,
  ): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const body = Buffer.from(
      JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }),
    ).toString('base64url');
    const signature = this.hmac(`${header}.${body}`);
    return `${header}.${body}.${signature}`;
  }

  verify(token: string): JwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid JWT format');
    }
    const [header, body, sig] = parts;
    const expected = this.hmac(`${header}.${body}`);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);

    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid JWT signature');
    }

    const decoded = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as JwtPayload;

    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('JWT expired');
    }
    return decoded;
  }

  private hmac(data: string): string {
    return createHmac('sha256', this.env.get('JWT_SECRET'))
      .update(data)
      .digest('base64url');
  }
}
