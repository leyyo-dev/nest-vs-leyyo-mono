import { container, Fqn } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { ReportsService } from '../areas/reports.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every day at 02:00: the report of the day. A lazy job (`scheduler.lazy`, `units.ts`): this file, its service
 * and the package are imported by the first run, never at start; the declaration is in the unit
 * file, so `@Scheduler()` takes no options.
 */
@Fqn(FQN)
@Scheduler()
export class DailyReportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(ReportsService).monthly('2026-11') };
  }
}
