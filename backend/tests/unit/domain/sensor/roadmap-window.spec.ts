import { SlidingWindowBuffer } from '../../../../src/domain/sensor/SlidingWindowBuffer';
import { TelemetryEvaluationEngine } from '../../../../src/domain/sensor/TelemetryEvaluationEngine';
import { SensorType } from '../../../../src/domain/sensor/SensorType';
import { ThresholdRule } from '../../../../src/domain/sensor/ThresholdRule';
import { TelemetryValue } from '../../../../src/domain/common/TelemetryValue';

describe('Roadmap window behaviour', () => {
  it('maintains the median through duplicate values, rollover and clear', () => {
    for (const capacity of [3, 4, 17, 128]) {
      const buffer = new SlidingWindowBuffer(capacity);
      const values: number[] = [];
      for (let i = 0; i < 500; i++) {
        const value = (i * 37 % 23) - 10;
        buffer.push(value);
        values.push(value);
        if (values.length > capacity) values.shift();
        const sorted = [...values].sort((a, b) => a - b);
        const m = Math.floor(sorted.length / 2);
        expect(buffer.movingMedian()).toBe(sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2);
        expect(buffer.movingAverage()).toBeCloseTo(values.reduce((a, b) => a + b, 0) / values.length);
      }
      buffer.clear();
      expect(buffer.movingMedian()).toBe(0);
    }
  });

  it('filters isolated vibration spikes while preserving sustained changes and other sensor types', () => {
    const rule = ThresholdRule.create('s', TelemetryValue.create(5, 'u'), TelemetryValue.create(10, 'u'), 8);
    const engine = new TelemetryEvaluationEngine();
    const buffer = new SlidingWindowBuffer(8);
    [1, 1, 1, 1, 1].forEach(v => buffer.push(v));
    const result = engine.evaluate(buffer, rule, 100, SensorType.MOTOR_VIBRATION);
    expect(result.movingAverage).toBe(1);
    expect(result.breachDetected).toBe(false);
    expect(engine.evaluate(buffer, rule, 100, SensorType.BELT_VELOCITY).movingAverage).toBeGreaterThan(1);
  });

  it('shares concurrent warm-up and restores chronological values', async () => {
    const load = jest.fn(async () => [1, 2, 3]);
    const engine = new TelemetryEvaluationEngine(load);
    const [a, b] = await Promise.all([engine.ensureBuffer('s', 4), engine.ensureBuffer('s', 4)]);
    expect(a).toBe(b);
    expect(a.snapshot()).toEqual([1, 2, 3]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('preserves filtered values when resizing a window', async () => {
    const engine = new TelemetryEvaluationEngine(async () => [1, 1, 1, 1]);
    const rule = ThresholdRule.create('s', TelemetryValue.create(5, 'u'), TelemetryValue.create(10, 'u'), 8);
    const buffer = await engine.ensureBuffer('s', 8, SensorType.MOTOR_VIBRATION);
    engine.evaluate(buffer, rule, 20, SensorType.MOTOR_VIBRATION);
    const resized = await engine.ensureBuffer('s', 4, SensorType.MOTOR_VIBRATION);
    expect(resized.snapshot()).toEqual([1, 1, 1, 1]);
  });
});
