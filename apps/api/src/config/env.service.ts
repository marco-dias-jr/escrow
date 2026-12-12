import { Inject, Injectable } from '@nestjs/common'
import type { AppEnv } from './env.schema.js'

export const APP_ENV_TOKEN = Symbol('APP_ENV')

@Injectable()
export class EnvService {
    constructor(@Inject(APP_ENV_TOKEN)
    private readonly env: AppEnv) { }

    get<K extends keyof AppEnv>(key: K):
        AppEnv[K] {
        return this.env[key]
    }
}