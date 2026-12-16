import { Module } from '@nestjs/common';
import { pool } from '../infrastructure/persistence/connection';
import { HttpWebhookDispatcherAdapter } from '../infrastructure/webhook/HttpWebhookDispatcherAdapter';
import { OutboxRelay } from '../infrastructure/webhook/OutboxRelay';

@Module({
  providers: [{
    provide: OutboxRelay,
    useFactory: () => {
      const url = process.env.WEBHOOK_URL;
      if (!url) return new OutboxRelay(pool);
      const secret = process.env.WEBHOOK_SECRET;
      const timeout = Number(process.env.WEBHOOK_TIMEOUT_MS ?? 5000);
      const parsed = new URL(url);
      if (!secret || !Number.isInteger(timeout) || timeout < 1 || timeout > 60000 ||
          (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)))) {
        throw new Error('Configure WEBHOOK_SECRET, a valid timeout and an HTTPS webhook URL (or localhost).');
      }
      return new OutboxRelay(pool, new HttpWebhookDispatcherAdapter(url, secret, timeout));
    },
  }],
})
export class OutboxModule {}
