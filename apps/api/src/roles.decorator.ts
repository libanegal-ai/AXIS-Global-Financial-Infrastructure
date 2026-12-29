import { SetMetadata } from '@nestjs/common';
export const ROLES_KEY = 'axis_roles';
export type AxisRole = 'OWNER' | 'ADMIN' | 'FINANCE' | 'VIEWER';
export const Roles = (...roles: AxisRole[]) => SetMetadata(ROLES_KEY, roles);