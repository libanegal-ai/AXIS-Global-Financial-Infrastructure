import dotenv from 'dotenv';
import path from 'node:path';
import 'reflect-metadata';
import helmet from 'helmet';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function bootstrap() {
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in production');
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('A 32-character JWT_SECRET is required in production');
    if (!process.env.BOOTSTRAP_ADMIN_EMAIL || !process.env.BOOTSTRAP_ADMIN_PASSWORD) throw new Error('BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD are required for initial owner provisioning');
    if (!process.env.WEB_ORIGIN || process.env.WEB_ORIGIN.split(',').some((origin) => origin.trim() === '*')) throw new Error('A specific WEB_ORIGIN is required in production; wildcard CORS is forbidden');
  }
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.use(helmet());
  const allowedOrigins = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',').map((origin) => origin.trim()).filter(Boolean);
  app.enableCors({ origin: allowedOrigins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  const config = new DocumentBuilder().setTitle('AXIS API')
    .setDescription('AXIS financial operations API. Payment endpoints are simulated and do not move real funds.')
    .setVersion('0.2.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
bootstrap();