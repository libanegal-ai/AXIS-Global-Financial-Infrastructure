import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports API and database readiness', async () => {
    const prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };
    const controller = new HealthController(prisma as never);
    const result = await controller.check();
    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
    expect(result.service).toBe('axis-api');
    expect(result.mode).toBe('demo');
  });

  it('fails readiness when the database is unavailable', async () => {
    const prisma = { $queryRaw: jest.fn().mockRejectedValue(new Error('database down')) };
    const controller = new HealthController(prisma as never);
    await expect(controller.check()).rejects.toThrow('Service Unavailable');
  });
});
