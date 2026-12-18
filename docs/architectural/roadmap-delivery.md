# Roadmap delivery requirements

> Os critérios de integração complementam as histórias internas. FG-I01 a FG-I04 cobrem entrega, filtragem, identidade e previsão. [Diagrama e provas](../integracao-bridge.md).

This specification extends FG09–FG11 and the existing telemetry and persistence stories. References are ROADMAP.md, KB §§3, 6, 8, 20, 23, 28 and ADR-0001–0008.

## Acceptance criteria

1. Maintain bounded per-sensor windows with incremental median updates, including duplicates and rollover. For vibration and optical counters, replace an isolated outlier for evaluation with the prior median when it lies outside the prior window's 1.5 IQR fences. Require at least four prior samples. Persist the original raw reading and calculate window statistics from the filtered signal. Restore active windows in chronological order from persisted readings on startup and lazily for newly configured sensors.
2. Reject stale line and threshold writes with 409 using version predicates. Serialize stock adjustments and audit movements with a row lock in one transaction. Exercise concurrent operations against PostgreSQL.
3. Insert an outbox event with each alert in the same transaction. A background worker claims due events with SKIP LOCKED, signs the exact JSON body with HMAC-SHA256, and retries transient failures with exponential backoff up to five attempts. Webhook delivery is disabled until configured. Receivers should deduplicate using the event ID.
4. Validate request bodies and query parameters at the HTTP boundary with Joi, stripping unknown fields and returning structured 400 diagnostics. Cover authorization and domain errors in Supertest and chained Bruno workflows.
5. Expose public Prometheus text at GET /api/v1/metrics with ingestion counters by sensor type, evaluation duration, active alerts by severity and lines by status. Read operational gauges from PostgreSQL. Restrict scraper access at the network boundary in production.

## Processing and delivery

See [the sequence diagram](roadmap-delivery.puml). Window state is process-local and requires sensor affinity when running multiple instances. Webhooks provide at-least-once delivery. Production deployments must configure a reachable HTTPS receiver and a signing secret, apply database migrations and provision non-default credentials.
