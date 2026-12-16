import { createHmac } from 'node:crypto';
import { IAlertWebhookDispatcher } from '../../application/alert/IAlertWebhookDispatcher';

export class WebhookResponseError extends Error {
  constructor(public readonly status: number) { super(`Webhook returned HTTP ${status}`); }
  get retryable(): boolean { return this.status === 429 || this.status >= 500; }
}

export class HttpWebhookDispatcherAdapter implements IAlertWebhookDispatcher {
  constructor(
    private readonly url: string,
    private readonly secret: string,
    private readonly timeoutMs: number,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async dispatch(eventId: string, payload: unknown): Promise<void> {
    const body = JSON.stringify(payload);
    const signature = createHmac('sha256', this.secret).update(body).digest('hex');
    const response = await this.fetcher(this.url, {
      method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(this.timeoutMs),
      headers: { 'Content-Type': 'application/json', 'X-FlowGuard-Signature': `sha256=${signature}`, 'X-FlowGuard-Event-Id': eventId },
    });
    if (!response.ok) throw new WebhookResponseError(response.status);
  }
}
