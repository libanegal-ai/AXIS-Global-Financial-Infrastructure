import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
    await this.organization.upsert({
      where: { id: 'axis-demo-org' },
      update: {},
      create: { id: 'axis-demo-org', name: 'AXIS Demo Organization' },
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
