import { MetricsRegistry } from '../../../src/infrastructure/metrics/MetricsRegistry';
import { SensorType } from '../../../src/domain/sensor/SensorType';

describe('Prometheus metrics', () => {
  it('exports counters, evaluation timing and operational gauges', () => {
    const registry = new MetricsRegistry();
    registry.recordIngestion(SensorType.MOTOR_VIBRATION, 2);
    registry.recordIngestion(SensorType.MOTOR_VIBRATION, 4);
    const output = registry.render({ WARNING: 2, CRITICAL: 1 }, { RUNNING: 3 });
    expect(output).toContain('# TYPE flowguard_telemetry_readings_ingested_total counter');
    expect(output).toContain('flowguard_telemetry_readings_ingested_total{sensor_type="MOTOR_VIBRATION"} 2');
    expect(output).toContain('flowguard_active_anomaly_alerts{severity="CRITICAL"} 1');
    expect(output).toContain('flowguard_conveyor_lines_total{status="RUNNING"} 3');
    expect(output).toContain('flowguard_sliding_window_evaluation_duration_ms');
  });
});
