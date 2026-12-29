import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import * as bcrypt from 'bcryptjs';
jest.mock('bcryptjs', () => ({ compare: jest.fn() }));
describe('AuthService', () => {
  it('rejects unknown users with a generic error', async () => {
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue(null) } };
    const jwt = { signAsync: jest.fn() };
    const service = new AuthService(prisma as never, jwt as never);
    await expect(service.login('nobody@example.com', 'not-a-real-password'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
  it('issues an organization-scoped token for a valid user', async () => {
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue({
      id: 'user-1', email: 'owner@example.com', isActive: true, passwordHash: 'hash',
      memberships: [{ organizationId: 'org-1', role: 'OWNER' }],
    }) } };
    const jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
    const service = new AuthService(prisma as never, jwt as never);
    await expect(service.login('OWNER@example.com', 'correct-password'))
      .resolves.toMatchObject({ accessToken: 'signed.jwt.token', user: { organizationId: 'org-1', role: 'OWNER' } });
  });
});