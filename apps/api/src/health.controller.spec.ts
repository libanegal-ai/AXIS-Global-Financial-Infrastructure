import { HealthController } from './health.controller';
describe('HealthController', () => {
  it('reports the API as healthy and demo-only', () => {
    const result = new HealthController().check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('axis-api');
    expect(result.mode).toBe('demo');
    expect(result.timestamp).toBeTruthy();
  });
});
