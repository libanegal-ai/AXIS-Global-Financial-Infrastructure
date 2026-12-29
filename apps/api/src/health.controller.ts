import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Health and database readiness check' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'connected', service: 'axis-api', mode: 'demo', timestamp: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({ status: 'unavailable', database: 'disconnected', service: 'axis-api' });
    }
  }
}
