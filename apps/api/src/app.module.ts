import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { HealthController } from './health.controller';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PrismaService } from './prisma.service';
@Module({
  imports: [JwtModule.registerAsync({
    useFactory: () => {
      const secret = process.env.JWT_SECRET;
      if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be set and contain at least 32 characters');
      return { secret, signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as never } };
    },
  })],
  controllers: [HealthController, AuthController, PaymentsController],
  providers: [PrismaService, AuthService, JwtAuthGuard, PaymentsService],
})
export class AppModule {}