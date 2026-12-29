import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PaymentsController } from './payments.controller';
@Module({ controllers: [HealthController, PaymentsController] })
export class AppModule {}
