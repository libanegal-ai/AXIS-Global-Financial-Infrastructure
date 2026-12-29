import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [HealthController, PaymentsController],
  providers: [PrismaService, PaymentsService],
})
export class AppModule {}
