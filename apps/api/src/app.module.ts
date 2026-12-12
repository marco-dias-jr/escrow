import { Module } from '@nestjs/common'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { EnvModule } from './config/env.module.js'
import { InfrastructureModule } from './infrastructure/infrastructure.module.js'
import { HealthController } from './presentation/health.controller.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { EscrowModule } from './modules/escrow/escrow.module.js'

@Module({
  imports: [EnvModule, InfrastructureModule, AuthModule, EscrowModule],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
