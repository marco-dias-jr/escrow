import 'dotenv/config'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'
import { setupApp } from './setup-app.js'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  const env = setupApp(app)

  await app.listen(env.get('PORT'))
}
await bootstrap()
