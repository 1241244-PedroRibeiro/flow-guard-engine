import { Module } from '@nestjs/common';
import { MetricsRegistry } from '../infrastructure/metrics/MetricsRegistry';
import { PostgresMetricsQuery } from '../infrastructure/metrics/PostgresMetricsQuery';
import { pool } from '../infrastructure/persistence/connection';
import { MetricsController } from './http/controllers/MetricsController';

@Module({
  controllers: [MetricsController],
  providers: [MetricsRegistry, { provide: PostgresMetricsQuery, useFactory: () => new PostgresMetricsQuery(pool) }],
  exports: [MetricsRegistry],
})
export class MetricsModule {}
