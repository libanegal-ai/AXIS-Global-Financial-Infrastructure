import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
    const organization = await this.organization.upsert({ where: { id: 'axis-demo-org' }, update: {}, create: { id: 'axis-demo-org', name: 'AXIS Demo Organization' } });
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.toLowerCase().trim();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (email && password) {
      if (password.length < 16) throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 16 characters');
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await this.user.upsert({ where: { email }, update: {}, create: { email, passwordHash } });
      await this.organizationMember.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
        update: { role: 'OWNER' },
        create: { userId: user.id, organizationId: organization.id, role: 'OWNER' },
      });
    }
  }
  async onModuleDestroy() { await this.$disconnect(); }
}