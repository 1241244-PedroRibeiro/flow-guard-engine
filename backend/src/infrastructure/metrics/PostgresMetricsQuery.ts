import { Pool } from 'pg';

export class PostgresMetricsQuery {
  constructor(private readonly pool: Pool) {}
  async read(): Promise<{ alerts: Record<string, number>; lines: Record<string, number> }> {
    const { rows } = await this.pool.query(`
      SELECT 'alert' AS kind, severity AS label, count(*)::int AS total FROM anomaly_alerts
       WHERE status IN ('OPEN', 'ACKNOWLEDGED') GROUP BY severity
      UNION ALL
      SELECT 'line', operational_status, count(*)::int FROM conveyor_lines GROUP BY operational_status`);
    const alerts: Record<string, number> = {}, lines: Record<string, number> = {};
    for (const row of rows) (row.kind === 'alert' ? alerts : lines)[row.label] = row.total;
    return { alerts, lines };
  }
}
