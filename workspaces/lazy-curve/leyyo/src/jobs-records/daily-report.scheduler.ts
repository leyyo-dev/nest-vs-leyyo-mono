import { container, Fqn, Lazy } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { ReportsService } from '../areas/reports.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every day at 02:00: the report of the day. A job marked `@Lazy()`: `leyyo extract` writes
 * its options into `src/leyyo/gen/lazy.ts`; this file, its service and the package load on its first
 * run.
 */
@Fqn(FQN)
@Lazy()
@Scheduler({ pattern: '0 2 * * *', description: 'the report of the day' })
export class DailyReportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(ReportsService).monthly('2026-11') };
  }
}
