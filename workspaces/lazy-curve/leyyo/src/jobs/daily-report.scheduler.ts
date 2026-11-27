import { catalog, container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { ReportsService } from '../areas/reports.service.ts';

/**
 * Every day at 02:00: the report of the day. The class is light, as its decorator runs at start;
 * the reports service and pdfkit are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 2 * * *', description: 'the report of the day' })
export class DailyReportScheduler extends BaseScheduler<{ result: string }> {
  /** Resolves the service of the unit, then runs it. */
  override async run(): Promise<{ result: string }> {
    const service = (await catalog.resolve('velo.shop.ReportsService')) as typeof ReportsService;
    return { result: await container.get(service).monthly('2026-11') };
  }
}
