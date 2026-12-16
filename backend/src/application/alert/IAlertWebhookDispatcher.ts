export interface IAlertWebhookDispatcher {
  dispatch(eventId: string, payload: unknown): Promise<void>;
}
