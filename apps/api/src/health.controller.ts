import { Controller, Get } from '@nestjs/common';
@Controller('health')
export class HealthController {
  @Get()
  check() { return { status: 'ok', service: 'axis-api', mode: 'demo', timestamp: new Date().toISOString() }; }
}
