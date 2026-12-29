import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
export interface AuthenticatedRequest extends Request {
  user: { sub: string; email: string; organizationId: string; role: 'OWNER' | 'ADMIN' | 'FINANCE' | 'VIEWER' };
}
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    try {
      request.user = await this.jwt.verifyAsync(header.slice(7), { algorithms: ['HS256'] });
      if (!request.user.sub || !request.user.organizationId || !request.user.role) throw new UnauthorizedException();
      return true;
    } catch { throw new UnauthorizedException('Invalid or expired access token'); }
  }
}