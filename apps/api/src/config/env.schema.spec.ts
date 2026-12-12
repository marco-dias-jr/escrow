import { validateEnv } from './env.schema.js';

const validRawEnv = {
  NODE_ENV: 'test',
  PORT: '3001',
  DATABASE_URL: 'postgresql://user:pass@host-pooler.neon.tech/db?sslmode=require',
  REDIS_URL: 'rediss://default:pass@upstash.io:6379',
  JWT_SECRET: 'a'.repeat(32),
  FRONTEND_URL: 'http://localhost:3000',
};

describe('validateEnv', () => {
  it('should validate and coerce PORT to number', () => {
    const env = validateEnv(validRawEnv);
    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('test');
  });

  it('should fail immediately when DATABASE_URL is missing', () => {
    const { DATABASE_URL: _, ...missingDb } = validRawEnv;
    expect(() => validateEnv(missingDb)).toThrow(/DATABASE_URL/);
  });

  it('should fail when JWT_SECRET has fewer than 32 characters', () => {
    expect(() => validateEnv({ ...validRawEnv, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/,
    );
  });
});
