import { z } from 'zod'

const publicEnvSchema = z.object({
    NEXT_PUBLIC_API_URL: z.url('NEXT_PUBLIC_API_URL must be a valid URL'),
})

export const publicEnv = publicEnvSchema.parse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
})

const serverEnvSchema = z.object({
    API_INTERNAL_URL: z.url().optional(),
})

export function getServerApiUrl(): string {
    const parsed = serverEnvSchema.parse({
        API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    })
    return parsed.API_INTERNAL_URL ?? publicEnv.NEXT_PUBLIC_API_URL
}