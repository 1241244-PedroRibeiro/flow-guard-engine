import { SensorType } from '../../../domain/sensor/SensorType';

export interface ITelemetryMetrics {
  recordIngestion(type: SensorType, evaluationMs: number): void;
}
