import {
  type INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { EnvService } from './config/env.service.js';
import { DomainExceptionFilter } from './modules/escrow/infrastructure/filters/domain-exception.filter.js';

export function setupApp(app: INestApplication): EnvService {
  const env = app.get(EnvService);

  app.enableCors({
    origin: env.get('FRONTEND_URL'),
    credentials: true,
  });

  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalFilters(new DomainExceptionFilter());

  if (env.get('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Escrow B2B Milestones API')
      .setDescription(
        'B2B Escrow Platform, Milestone-Based Contracts, Fee Splitting, Disputes, and Auditing',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'bearer',
      )
      .addTag('Health')
      .addTag('Auth')
      .addTag('Contracts')
      .addTag('Disputes')
      .addTag('Dashboard')
      .build();

    const documentFactory = () =>
      SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('docs', app, documentFactory, {
      jsonDocumentUrl: 'docs-json',
    });
  }

  return env;
}
