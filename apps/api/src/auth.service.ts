import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from './prisma.service';
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}
  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() }, include: { memberships: true } });
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) throw new UnauthorizedException('Invalid email or password');
    const membership = user.memberships[0];
    if (!membership) throw new UnauthorizedException('User has no organization access');
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, organizationId: membership.organizationId, role: membership.role });
    return { accessToken, tokenType: 'Bearer', expiresIn: process.env.JWT_EXPIRES_IN ?? '15m', user: { id: user.id, email: user.email, organizationId: membership.organizationId, role: membership.role } };
  }
}