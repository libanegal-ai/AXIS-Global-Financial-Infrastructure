import { Body, Controller, Get, Post, BadRequestException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { PaymentsService } from './payments.service';

class CreatePaymentDto {
  @IsString() @Length(2, 120) counterparty!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.01) amount!: number;
  @IsString() @Length(3, 3) currency!: string;
  @IsOptional() @IsString() @Length(1, 120) reference?: string;
}

@ApiTags('payments')
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'List the latest simulated payments' })
  list() {
    return this.payments.list();
  }

  @Post()
  @ApiOperation({ summary: 'Create a simulated payment record; does not move funds' })
  create(@Body() dto: CreatePaymentDto) {
    if (!/^[A-Z]{3}$/.test(dto.currency)) {
      throw new BadRequestException('Currency must be a 3-letter uppercase code');
    }
    return this.payments.create(dto);
  }
}
