# Deployment and verification

## Ligação ao Bridge

Consulte [configuração e diagnóstico](../integracao-bridge.md). Confirme a saída HTTPS para o webhook e a entrada das consultas autenticadas do Bridge. Proteja /api/v1/metrics na rede, pois a rota é pública na aplicação. Verifique a fila após cada indisponibilidade.

## Production setup

Use a separate PostgreSQL database and JWT secret for each company. The application has no tenant isolation within a database. The included Compose file and seed data are for local development and API testing only.

1. Provision PostgreSQL 16, backups and a restricted database account. Set `DATABASE_URL` or the `DB_*` variables. Enable TLS for database connections as required by the deployment environment.
2. Set `NODE_ENV=production` and a unique `JWT_SECRET` of at least 32 characters. Configure `CORS_ALLOWED_ORIGINS` for the actual clients. Store secrets in the deployment secret manager.
3. Run `npm run migrate` before starting the API. The migration runner records applied files and skips development seeds. Existing installations should back up and test migrations before upgrading. The container includes the same scripts and SQL.
4. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` temporarily, then run `npm run bootstrap:admin` on a fresh database. Remove both variables after provisioning. Additional users can be provisioned through the API.
5. Start the API with `npm start`. Check `/api/v1/health` and scrape `/api/v1/metrics`. Restrict access to the metrics endpoint at the network boundary. Terminate TLS at the deployment ingress.

## Webhooks

Set `WEBHOOK_URL` to the HTTPS receiver, `WEBHOOK_SECRET` to a unique signing secret and optionally `WEBHOOK_TIMEOUT_MS` (default 5000). Without a URL, events remain pending. Verify `X-FlowGuard-Signature` against the exact request bytes using HMAC-SHA256 and constant-time comparison. Deduplicate using `X-FlowGuard-Event-Id`. Monitor pending and failed outbox rows. Network errors, HTTP 429 and 5xx retry up to five times. Other HTTP failures are marked failed immediately.

## Verification

For a disposable local database, run `npm run migrate -- --seed` with `NODE_ENV=development`, then start the API. Run `npx @usebruno/cli run --env local` from `backend/tests/bruno/FlowGuard`. The collection creates test data and must never target production.

Run `npm test` for unit and Supertest suites. Set `FLOWGUARD_TEST_DATABASE_URL` to a disposable PostgreSQL database to enable the real concurrency and webhook integration suite. The suite creates and removes its own schema. The account needs schema creation permissions.

Window state and ingestion counters are process-local. Route each sensor consistently to one API instance. On restart, active windows are rebuilt from persisted raw readings. Coordinate routing and deployment before adding instances. A crash after a successful webhook POST can cause a duplicate delivery.
