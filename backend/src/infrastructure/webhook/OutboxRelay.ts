import { Pool } from 'pg';
import { IAlertWebhookDispatcher } from '../../application/alert/IAlertWebhookDispatcher';
import { WebhookResponseError } from './HttpWebhookDispatcherAdapter';

/** Each delivery holds one row lock until its outcome is recorded. */
export class OutboxRelay {
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopped = false;

  constructor(private readonly pool: Pool, private readonly dispatcher?: IAlertWebhookDispatcher) {}

  onModuleInit(): void { if (this.dispatcher) this.schedule(0); }
  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.poll().catch(err => console.error('[FlowGuard outbox]', err.message))
        .finally(() => { this.running = undefined; this.schedule(1000); });
    }, delay);
    this.timer.unref();
  }

  async poll(): Promise<void> {
    if (!this.dispatcher) return;
    for (let i = 0; i < 20 && !this.stopped; i++) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `SELECT id, payload, attempt_count FROM outbox_webhook_events
            WHERE delivery_status = 'PENDING' AND next_attempt_at <= NOW()
            ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`,
        );
        if (!rows.length) { await client.query('COMMIT'); return; }
        const event = rows[0];
        const attempts = Number(event.attempt_count) + 1;
        try {
          await this.dispatcher.dispatch(event.id, event.payload);
        } catch (error) {
          const failed = attempts >= 5 || (error instanceof WebhookResponseError && !error.retryable);
          await client.query(
            `UPDATE outbox_webhook_events SET attempt_count = $2, delivery_status = $3::text,
              next_attempt_at = NOW() + ($4 * INTERVAL '1 second'),
              processed_at = CASE WHEN $3::text = 'FAILED' THEN NOW() ELSE NULL END WHERE id = $1`,
            [event.id, attempts, failed ? 'FAILED' : 'PENDING', Math.min(300, 2 ** (attempts - 1))],
          );
          await client.query('COMMIT');
          continue;
        }
        await client.query(
          `UPDATE outbox_webhook_events SET delivery_status = 'DISPATCHED', attempt_count = $2,
            processed_at = NOW() WHERE id = $1`, [event.id, attempts],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }
    }
  }
}
