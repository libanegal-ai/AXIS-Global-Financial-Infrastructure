import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { HealthController } from './health.controller';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { NearIntentsController } from './near-intents.controller';
import { NearIntentsService } from './near-intents.service';
import { NearOwnerIntentsController } from './near-owner-intents.controller';
import { NearOwnerIntentsService } from './near-owner-intents.service';
import { PrismaService } from './prisma.service';
import { RolesGuard } from './roles.guard';
@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be set and contain at least 32 characters');
        return { secret, signOptions: { algorithm: 'HS256' as const, expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as never } };
      },
    }),
  ],
  controllers: [HealthController, AuthController, PaymentsController, NearIntentsController, NearOwnerIntentsController],
  providers: [PrismaService, AuthService, JwtAuthGuard, RolesGuard, PaymentsService, NearIntentsService, NearOwnerIntentsService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}