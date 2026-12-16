import { TelemetryEvaluationEngine } from '../../domain/sensor/TelemetryEvaluationEngine';
import { SensorType } from '../../domain/sensor/SensorType';

export class WindowBootstrap {
  constructor(
    private readonly engine: TelemetryEvaluationEngine,
    private readonly repository: { activeWindows(): Promise<{ id: string; capacity: number; sensorType: SensorType }[]> },
  ) {}

  async onModuleInit(): Promise<void> {
    for (const window of await this.repository.activeWindows()) {
      await this.engine.ensureBuffer(window.id, window.capacity, window.sensorType);
    }
  }
}
