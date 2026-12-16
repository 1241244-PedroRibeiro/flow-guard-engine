import { randomUUID, createHmac } from 'node:crypto';
import { createServer, Server } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { PostgresPlantTopologyRepository } from '../../src/infrastructure/persistence/repositories/PostgresPlantTopologyRepository';
import { PostgresSensorTelemetryRepository } from '../../src/infrastructure/persistence/repositories/PostgresSensorTelemetryRepository';
import { PostgresSparePartStockRepository } from '../../src/infrastructure/persistence/repositories/PostgresSparePartStockRepository';
import { OptimisticConcurrencyConflictException } from '../../src/domain/common/exceptions/OptimisticConcurrencyConflictException';
import { LineStatus } from '../../src/domain/topology/LineStatus';
import { TelemetryValue } from '../../src/domain/common/TelemetryValue';
import { TelemetryReading } from '../../src/domain/sensor/TelemetryReading';
import { AnomalyAlert } from '../../src/domain/alert/AnomalyAlert';
import { AlertSeverity } from '../../src/domain/alert/AlertSeverity';
import { HttpWebhookDispatcherAdapter } from '../../src/infrastructure/webhook/HttpWebhookDispatcherAdapter';
import { OutboxRelay } from '../../src/infrastructure/webhook/OutboxRelay';

const databaseUrl = process.env.FLOWGUARD_TEST_DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;

suite('PostgreSQL roadmap integration', () => {
  const schema = `test_${randomUUID().replace(/-/g, '')}`;
  const admin = new Pool({ connectionString: databaseUrl });
  let pool: Pool;
  let server: Server;
  beforeAll(async () => {
    await admin.query(`CREATE SCHEMA ${schema}`);
    pool = new Pool({ connectionString: databaseUrl, options: `-c search_path=${schema},public` });
    const dir = join(__dirname, '../../src/infrastructure/persistence/migrations');
    for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      await pool.query(readFileSync(join(dir, file), 'utf8'));
    }
  }, 30000);
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (pool) await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  });

  it('rejects concurrent stale line and threshold writes', async () => {
    const topology = new PostgresPlantTopologyRepository(pool);
    const lineId = 'b2c3d4e5-f6a7-4b6c-9d0e-112233445566';
    const [a, b] = await Promise.all([topology.findLineById(lineId), topology.findLineById(lineId)]);
    a!.updateStatus(LineStatus.DEGRADED_WARNING, a!.version);
    b!.updateStatus(LineStatus.MAINTENANCE, b!.version);
    const lines = await Promise.allSettled([topology.saveLine(a!), topology.saveLine(b!)]);
    expect(lines.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((lines.find(r => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(OptimisticConcurrencyConflictException);

    const sensors = new PostgresSensorTelemetryRepository(pool);
    const rule = (await sensors.findThresholdRuleBySensorId('c3d4e5f6-a7b8-4c7d-8e1f-223344556677'))!;
    const updated = rule.updateLimits(TelemetryValue.create(5, 'mm/s'), TelemetryValue.create(8, 'mm/s'));
    const rules = await Promise.allSettled([sensors.saveThresholdRule(updated), sensors.saveThresholdRule(updated)]);
    expect(rules.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((rules.find(r => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(OptimisticConcurrencyConflictException);
  });

  it('serializes competing stock deductions and records only successful movements', async () => {
    const stock = new PostgresSparePartStockRepository(pool);
    const part = 'e5f6a7b8-c9d0-4e9f-8a3b-445566778891';
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => stock.adjustStockWithLock(
      part, 'CONSUMPTION', 10, 'Concurrent maintenance', '11111111-1111-4111-8111-111111111101',
    )));
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(2);
    expect((await stock.findById(part))!.stockUnits.value).toBe(5);
    expect((await pool.query('SELECT count(*)::int AS n FROM spare_part_movements WHERE part_id = $1', [part])).rows[0].n).toBe(2);
  });

  it('persists alert and outbox atomically and retries signed deliveries', async () => {
    const sensorId = 'c3d4e5f6-a7b8-4c7d-8e1f-223344556677';
    const lineId = 'b2c3d4e5-f6a7-4b6c-9d0e-112233445566';
    const reading = TelemetryReading.create({ id: randomUUID(), sensorId, rawValue: 9, movingAverage: 9,
      movingMedian: 9, unit: 'mm/s', windowSampleCount: 1, recordedAt: new Date() });
    const alert = AnomalyAlert.create({ id: randomUUID(), sensorId, lineId, readingId: reading.id,
      severity: AlertSeverity.CRITICAL, message: 'Test alert', triggeredAt: new Date() });
    await new PostgresSensorTelemetryRepository(pool).ingestTelemetryAtomically({ reading, alert, newLineStatusIfBreach: LineStatus.FAULT_HALTED });
    let received = 0;
    let validSignature = false;
    server = createServer((req, res) => {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        validSignature = req.headers['x-flowguard-signature'] === `sha256=${createHmac('sha256', 'test-secret').update(body).digest('hex')}`;
        res.writeHead(++received === 1 ? 503 : 200).end();
      });
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address() as { port: number };
    const relay = new OutboxRelay(pool, new HttpWebhookDispatcherAdapter(`http://127.0.0.1:${address.port}`, 'test-secret', 3000));
    await relay.poll();
    let event = (await pool.query('SELECT * FROM outbox_webhook_events WHERE alert_id = $1', [alert.id])).rows[0];
    expect(event).toMatchObject({ delivery_status: 'PENDING', attempt_count: 1 });
    await pool.query('UPDATE outbox_webhook_events SET next_attempt_at = NOW() WHERE id = $1', [event.id]);
    await relay.poll();
    event = (await pool.query('SELECT * FROM outbox_webhook_events WHERE id = $1', [event.id])).rows[0];
    expect(event).toMatchObject({ delivery_status: 'DISPATCHED', attempt_count: 2 });
    expect(validSignature).toBe(true);
  });
});
