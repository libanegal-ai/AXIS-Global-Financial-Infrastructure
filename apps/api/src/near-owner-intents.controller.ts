import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { NearOwnerIntentsService } from './near-owner-intents.service';

class AgentCreateOwnerDto {
  @IsString() @MaxLength(80) name!: string;
  @IsObject() owner!: { type: 'near'; account_id: string; public_key: string };
  @IsObject() policy!: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(128) external_user_id?: string;
}
class SubmitOwnerIntentDto { @IsObject() signed_data!: Record<string, unknown>; }

@ApiTags('NEAR Agent Owner Signing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('OWNER', 'ADMIN')
@Controller('api/v1/near-intents/agent/owner')
export class NearOwnerIntentsController {
  constructor(private readonly ownerIntents: NearOwnerIntentsService) {}
  @Post('intents')
  @ApiOperation({ summary: 'Prepare an agent_create intent for the authenticated owner to sign' })
  generate(@Req() req: AuthenticatedRequest, @Headers('idempotency-key') key: string, @Body() body: AgentCreateOwnerDto) {
    if (body.owner?.type !== 'near' || !/^[a-z0-9._-]{2,64}$/.test(body.owner.account_id) || !/^ed25519:[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(body.owner.public_key)) throw new BadRequestException('A valid NEAR owner account and ed25519 public key are required.');
    return this.ownerIntents.generateAgentCreate({ organizationId: req.user.organizationId, actorId: req.user.sub }, body, key);
  }
  @Post('intents/:correlationId/submit')
  @ApiOperation({ summary: 'Submit the owner wallet signature for a previously generated agent_create intent' })
  submit(@Req() req: AuthenticatedRequest, @Param('correlationId') correlationId: string, @Body() body: SubmitOwnerIntentDto) {
    return this.ownerIntents.submitAgentCreate({ organizationId: req.user.organizationId, actorId: req.user.sub }, correlationId, body.signed_data);
  }
  @Get('intents/:correlationId/status')
  @ApiOperation({ summary: 'Read the status of an owner intent belonging to the authenticated user' })
  status(@Req() req: AuthenticatedRequest, @Param('correlationId') correlationId: string, @Query('wait_ms') waitMs?: string) {
    const parsed = waitMs === undefined ? 0 : Number(waitMs);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 30000) throw new BadRequestException('wait_ms must be an integer between 0 and 30000.');
    return this.ownerIntents.agentCreateStatus({ organizationId: req.user.organizationId, actorId: req.user.sub }, correlationId, parsed);
  }
}