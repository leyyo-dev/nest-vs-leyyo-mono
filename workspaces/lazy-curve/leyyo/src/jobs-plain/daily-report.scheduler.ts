import { container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { ReportsService } from '../areas/reports.service.ts';

/**
 * Every day at 02:00: the report of the day. The plain way: the job imports its service, and with
 * it pdfkit, at the top, so both load at start with the class.
 */
@Scheduler({ pattern: '0 2 * * *', description: 'the report of the day' })
export class DailyReportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(ReportsService).monthly('2026-11') };
  }
}
