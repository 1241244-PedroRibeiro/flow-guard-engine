import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MetricsController } from '../../src/presentation/http/controllers/MetricsController';
import { MetricsRegistry } from '../../src/infrastructure/metrics/MetricsRegistry';
import { PostgresMetricsQuery } from '../../src/infrastructure/metrics/PostgresMetricsQuery';
import { SensorType } from '../../src/domain/sensor/SensorType';

describe('Metrics endpoint', () => {
  let app: INestApplication;
  const registry = new MetricsRegistry();
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [MetricsController], providers: [
      { provide: MetricsRegistry, useValue: registry },
      { provide: PostgresMetricsQuery, useValue: { read: async () => ({ alerts: { CRITICAL: 1 }, lines: { RUNNING: 2 } }) } },
    ] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(async () => { await app.close(); });
  it('exposes counters and live gauges as Prometheus text', async () => {
    registry.recordIngestion(SensorType.MOTOR_VIBRATION, 0.5);
    const response = await request(app.getHttpServer()).get('/metrics');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.headers['content-type']).toContain('version=0.0.4');
    expect(response.headers['content-type']).toContain('charset=utf-8');
    expect(response.text).toContain('flowguard_telemetry_readings_ingested_total{sensor_type="MOTOR_VIBRATION"} 1');
    expect(response.text).toContain('flowguard_active_anomaly_alerts{severity="CRITICAL"} 1');
  });
});
