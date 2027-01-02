import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { PaymentsService } from './payments.service';
class CreatePaymentDto {
  @IsString() @Length(2, 120) counterparty!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.01) amount!: number;
  @IsString() @Length(3, 3) currency!: string;
  @IsOptional() @IsString() @Length(1, 120) reference?: string;
}
@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}
  @Get()
  @ApiOperation({ summary: 'List simulated payments for the authenticated organization' })
  list(@Req() request: AuthenticatedRequest) { return this.payments.list(request.user.organizationId); }
  @Post()
  @Roles('OWNER', 'ADMIN', 'FINANCE')
  @ApiOperation({ summary: 'Create an idempotent simulated payment record; does not move funds' })
  create(@Body() dto: CreatePaymentDto, @Req() request: AuthenticatedRequest, @Headers('idempotency-key') key?: string) {
    if (!/^[A-Z]{3}$/.test(dto.currency)) throw new BadRequestException('Currency must be a 3-letter uppercase code');
    if (!key || key.length < 8 || key.length > 128) throw new BadRequestException('A valid Idempotency-Key header (8-128 characters) is required');
    return this.payments.create(request.user.organizationId, request.user.sub, dto, key);
  }
}