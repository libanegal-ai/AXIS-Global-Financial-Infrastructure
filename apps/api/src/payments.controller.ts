import { Body, Controller, Get, Post, BadRequestException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
class CreatePaymentDto {
  @IsString() @Length(2, 120) counterparty!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsString() @Length(3, 3) currency!: string;
  @IsOptional() @IsString() @Length(1, 120) reference?: string;
}
@ApiTags('payments')
@Controller('api/v1/payments')
export class PaymentsController {
  private readonly records: Array<Record<string, unknown>> = [];
  @Get()
  list() { return { mode: 'SIMULATED', data: this.records }; }
  @Post()
  create(@Body() dto: CreatePaymentDto) {
    if (!/^[A-Z]{3}$/.test(dto.currency)) throw new BadRequestException('Currency must be a 3-letter uppercase code');
    const record = { id: `demo_${Date.now()}`, ...dto, status: 'SIMULATED_PENDING', simulated: true, createdAt: new Date().toISOString() };
    this.records.unshift(record);
    return record;
  }
}
