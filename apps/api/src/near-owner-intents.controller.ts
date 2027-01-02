import {
  BadRequestException, Body, Controller, Get, Headers, Param, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsISO8601, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { NearOwnerIntentsService } from './near-owner-intents.service';

class AgentCreateOwnerDto {
  @IsString() @MinLength(1) @MaxLength(80) name!: string;
  @IsObject() owner!: { type: 'near'; account_id: string; public_key?: string };
  @IsObject() policy!: Record<string, unknown>;
}
class GrantIssueDto {
  @IsString() agent_id!: string;
  @IsString() @MinLength(1) @MaxLength(64) label!: string;
  @IsISO8601() expires_at!: string;
}
class GrantRevokeDto {
  @IsString() agent_id!: string;
  @IsString() grant_id!: string;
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
    if (body.owner?.type !== 'near' || !/^[a-z0-9._-]{2,64}$/.test(body.owner.account_id) ||
      (body.owner.public_key && !/^ed25519:[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(body.owner.public_key))) {
      throw new BadRequestException('A valid NEAR owner account is required.');
    }
    return this.ownerIntents.generateAgentCreateIntent(
      { organizationId: req.user.organizationId, actorId: req.user.sub }, body, key,
    );
  }

  @Post('agents/:agentId/grants')
  @ApiOperation({ summary: 'Prepare an encrypted, owner-authorized NEAR grant_issue intent' })
  issueGrant(@Req() req: AuthenticatedRequest, @Param('agentId') agentId: string,
    @Headers('idempotency-key') key: string, @Body() body: Omit<GrantIssueDto, 'agent_id'>) {
    return this.ownerIntents.generateGrantIssue(
      { organizationId: req.user.organizationId, actorId: req.user.sub }, agentId, body.label, body.expires_at, key,
    );
  }

  @Get('agents/:agentId/grants')
  @ApiOperation({ summary: 'List grants for an agent owned by the authenticated owner' })
  listGrants(@Req() req: AuthenticatedRequest, @Param('agentId') agentId: string) {
    return this.ownerIntents.listGrants({ organizationId: req.user.organizationId, actorId: req.user.sub }, agentId);
  }

  @Post('agents/:agentId/grants/:grantId/revoke')
  @ApiOperation({ summary: 'Prepare an owner-signed grant_revoke intent' })
  revokeGrant(@Req() req: AuthenticatedRequest, @Param('agentId') agentId: string,
    @Param('grantId') grantId: string, @Headers('idempotency-key') key: string) {
    return this.ownerIntents.generateGrantRevoke(
      { organizationId: req.user.organizationId, actorId: req.user.sub }, agentId, grantId, key,
    );
  }

  @Post('intents/:correlationId/submit')
  @ApiOperation({ summary: 'Submit wallet-produced signed_data for an owned owner intent' })
  submit(@Req() req: AuthenticatedRequest, @Param('correlationId') correlationId: string, @Body() body: SubmitOwnerIntentDto) {
    return this.ownerIntents.submitOwnerIntent(
      { organizationId: req.user.organizationId, actorId: req.user.sub }, correlationId, body.signed_data,
    );
  }

  @Get('intents/:correlationId/status')
  @ApiOperation({ summary: 'Read and reconcile status of an owner intent' })
  status(@Req() req: AuthenticatedRequest, @Param('correlationId') correlationId: string, @Query('wait_ms') waitMs?: string) {
    const parsed = waitMs === undefined ? 0 : Number(waitMs);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 30000) throw new BadRequestException('wait_ms must be an integer between 0 and 30000.');
    return this.ownerIntents.ownerIntentStatus(
      { organizationId: req.user.organizationId, actorId: req.user.sub }, correlationId, parsed,
    );
  }
}
