import { Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler, type SchedulerContext } from '@leyyo/scheduler';
import { ReportWriter } from './report.writer.ts';

/** The nightly report with a typing mistake in its time zone. */
@Scheduler({ pattern: '0 2 * * *', timezone: 'Europe/Istanbull' })
export class TypoReportScheduler extends BaseScheduler<{ pid: number }> {
  @Inject(ReportWriter)
  private accessor _writer!: ReportWriter;

  /** Writes the report of the night. */
  override async run(ctx: SchedulerContext): Promise<{ pid: number }> {
    await this._writer.write(ctx);
    return { pid: process.pid };
  }
}
