import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { AgentSwapQuoteInput, NearIntentsService, OneClickQuoteInput } from './near-intents.service';

class OneClickQuoteDto implements OneClickQuoteInput {
  @IsIn(['EXACT_INPUT']) swapType!: 'EXACT_INPUT';
  @IsString() originAsset!: string;
  @IsString() destinationAsset!: string;
  @Matches(/^[1-9][0-9]*$/) amount!: string;
  @IsIn(['ORIGIN_CHAIN', 'INTENTS']) depositType!: 'ORIGIN_CHAIN' | 'INTENTS';
  @IsString() recipient!: string;
  @IsIn(['CONFIDENTIAL_INTENTS']) recipientType!: 'CONFIDENTIAL_INTENTS';
  @IsString() refundTo!: string;
  @IsIn(['INTENTS', 'ORIGIN_CHAIN']) refundType!: 'INTENTS' | 'ORIGIN_CHAIN';
  @IsIn(['basic']) confidentiality!: 'basic';
  @IsInt() @Min(1) @Max(5000) slippageTolerance!: number;
  @IsISO8601() deadline!: string;
}
class AgentSwapQuoteDto implements AgentSwapQuoteInput {
  @IsString() origin_asset!: string;
  @IsString() destination_asset!: string;
  @Matches(/^[1-9][0-9]*$/) amount!: string;
  @IsOptional() @IsString() min_amount_out?: string;
}

@ApiTags('NEAR Intents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('OWNER', 'ADMIN', 'FINANCE')
@Controller('api/v1/near-intents')
export class NearIntentsController {
  constructor(private readonly near: NearIntentsService) {}

  @Get('1click/tokens')
  @ApiOperation({ summary: 'List NEAR 1Click supported tokens (provider access gated)' })
  oneClickTokens() { return this.near.oneClickTokens(); }

  @Post('1click/quote')
  @ApiOperation({ summary: 'Request a dry-only NEAR 1Click Confidential Intents quote' })
  oneClickQuote(@Body() body: OneClickQuoteDto) { return this.near.oneClickDryQuote(body); }

  @Get('agent/network')
  @ApiOperation({ summary: 'Read NEAR Agent API network and dependency status' })
  agentNetwork() { return this.near.agentNetwork(); }

  @Get('agent/tokens')
  @ApiOperation({ summary: 'List NEAR Agent API supported assets' })
  agentTokens() { return this.near.agentTokens(); }

  @Post('agent/:agentId/swap/quote')
  @ApiOperation({ summary: 'Request a dry-only confidential NEAR Agent swap quote' })
  agentSwapQuote(@Param('agentId') agentId: string, @Body() body: AgentSwapQuoteDto) {
    return this.near.agentDrySwapQuote(agentId, body);
  }
}
