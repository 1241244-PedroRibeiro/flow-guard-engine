import { SensorType } from '../../domain/sensor/SensorType';
import { LineStatus } from '../../domain/topology/LineStatus';
import { AlertSeverity } from '../../domain/alert/AlertSeverity';
import { ITelemetryMetrics } from '../../application/sensor/ports/ITelemetryMetrics';

export class MetricsRegistry implements ITelemetryMetrics {
  private readonly ingested = new Map<string, number>();
  private lastEvaluationMs = 0;

  recordIngestion(type: SensorType, evaluationMs: number): void {
    this.ingested.set(type, (this.ingested.get(type) ?? 0) + 1);
    this.lastEvaluationMs = evaluationMs;
  }

  render(alerts: Record<string, number>, lines: Record<string, number>): string {
    const output = [
      '# HELP flowguard_telemetry_readings_ingested_total Successfully ingested readings.',
      '# TYPE flowguard_telemetry_readings_ingested_total counter',
      ...Object.values(SensorType).map(type => `flowguard_telemetry_readings_ingested_total{sensor_type="${type}"} ${this.ingested.get(type) ?? 0}`),
      '# HELP flowguard_sliding_window_evaluation_duration_ms Duration of the latest window evaluation in milliseconds.',
      '# TYPE flowguard_sliding_window_evaluation_duration_ms gauge',
      `flowguard_sliding_window_evaluation_duration_ms ${this.lastEvaluationMs}`,
      '# HELP flowguard_active_anomaly_alerts Active alerts by severity.',
      '# TYPE flowguard_active_anomaly_alerts gauge',
      ...Object.values(AlertSeverity).map(severity => `flowguard_active_anomaly_alerts{severity="${severity}"} ${alerts[severity] ?? 0}`),
      '# HELP flowguard_conveyor_lines_total Conveyor lines by operational status.',
      '# TYPE flowguard_conveyor_lines_total gauge',
      ...Object.values(LineStatus).map(status => `flowguard_conveyor_lines_total{status="${status}"} ${lines[status] ?? 0}`),
    ];
    return output.join('\n') + '\n';
  }
}
