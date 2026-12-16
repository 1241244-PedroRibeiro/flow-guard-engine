import { createHmac } from 'node:crypto';
import { HttpWebhookDispatcherAdapter } from '../../../src/infrastructure/webhook/HttpWebhookDispatcherAdapter';

describe('HTTP webhook dispatcher', () => {
  it('signs the exact JSON body and reports non-success responses', async () => {
    const fetcher = jest.fn(async () => ({ ok: false, status: 503 }));
    const dispatcher = new HttpWebhookDispatcherAdapter('https://receiver.example/events', 'secret', 1000, fetcher as any);
    await expect(dispatcher.dispatch('event-1', { severity: 'CRITICAL' })).rejects.toThrow();
    const options = (fetcher.mock.calls as any)[0][1];
    expect(options.headers['X-FlowGuard-Signature']).toBe('sha256=' + createHmac('sha256', 'secret').update(options.body).digest('hex'));
    expect(options.headers['X-FlowGuard-Event-Id']).toBe('event-1');
  });
});
