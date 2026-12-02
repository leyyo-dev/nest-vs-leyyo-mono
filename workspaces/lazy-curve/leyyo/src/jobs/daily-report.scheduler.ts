import { lazyEntry } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { ReportsService } from '../areas/reports.service.ts';

/** The service of the reports unit, imported by the first run that asks for it. */
const reports = lazyEntry<ReportsService>('velo.shop.ReportsService');

/**
 * Every day at 02:00: the report of the day. The class is light, as its decorator runs at start;
 * the reports service and pdfkit are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 2 * * *', description: 'the report of the day' })
export class DailyReportScheduler extends BaseScheduler<{ result: string }> {
  /** Loads the unit on the first run, then runs its service. */
  override async run(): Promise<{ result: string }> {
    return { result: await (await reports.get()).monthly('2026-11') };
  }
}
