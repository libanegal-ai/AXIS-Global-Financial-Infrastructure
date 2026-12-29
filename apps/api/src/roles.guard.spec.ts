import { ForbiddenException } from '@nestjs/common';
import { RolesGuard } from './roles.guard';
describe('RolesGuard', () => {
  const context = (role: string) => ({
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
  }) as never;
  it('allows an authorized finance role', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['OWNER', 'ADMIN', 'FINANCE']) };
    const guard = new RolesGuard(reflector as never);
    expect(guard.canActivate(context('FINANCE'))).toBe(true);
  });
  it('rejects read-only users from payment creation', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['OWNER', 'ADMIN', 'FINANCE']) };
    const guard = new RolesGuard(reflector as never);
    expect(() => guard.canActivate(context('VIEWER'))).toThrow(ForbiddenException);
  });
});