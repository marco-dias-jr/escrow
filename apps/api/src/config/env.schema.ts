import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z
    .url('DATABASE_URL must be a valid PostgreSQL URL')
    .refine(
      (v) => v.startsWith('postgres://') || v.startsWith('postgresql://'),
      'DATABASE_URL must start with postgres:// or postgresql://',
    ),
  REDIS_URL: z
    .url('REDIS_URL must be a valid Redis URL')
    .refine(
      (v) => v.startsWith('redis://') || v.startsWith('rediss://'),
      'REDIS_URL must start with redis:// or rediss://',
    ),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must have at least 32 characters'),
  FRONTEND_URL: z.url('FRONTEND_URL must be a valid URL'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => ` - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Environment variables verification failed:\n${formatted}`);
  }
  return parsed.data;
}
