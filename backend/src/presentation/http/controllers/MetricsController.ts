import { Controller, Get, Header } from '@nestjs/common';
import { MetricsRegistry } from '../../../infrastructure/metrics/MetricsRegistry';
import { PostgresMetricsQuery } from '../../../infrastructure/metrics/PostgresMetricsQuery';
import { Public } from '../middlewares/decorators';

@Controller()
export class MetricsController {
  constructor(private readonly registry: MetricsRegistry, private readonly query: PostgresMetricsQuery) {}

  @Get('metrics')
  @Public()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  async metrics(): Promise<string> {
    const { alerts, lines } = await this.query.read();
    return this.registry.render(alerts, lines);
  }
}
