import { Global, Module } from "@nestjs/common"
import { validateEnv } from "./env.schema.js"
import { APP_ENV_TOKEN, EnvService } from "./env.service.js"

@Global()
@Module({
    providers: [
        {
            provide: APP_ENV_TOKEN,
            useFactory: () => validateEnv(process.env)
        },
        EnvService
    ],
    exports: [EnvService]
})
export class EnvModule { }