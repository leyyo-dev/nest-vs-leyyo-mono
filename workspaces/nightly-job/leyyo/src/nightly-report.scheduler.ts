import { config, Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler, type SchedulerContext } from '@leyyo/scheduler';
import { ReportWriter } from './report.writer.ts';
import { SampleConfig } from './sample.config.ts';

/** Sends the sales report of the day every night at 02:00, by the clock of the shop. */
@Scheduler({
  pattern: () => config.get(SampleConfig).pattern,
  timezone: 'Europe/Istanbul',
  description: 'the nightly sales report',
})
export class NightlyReportScheduler extends BaseScheduler<{ pid: number }> {
  @Inject(ReportWriter)
  private accessor _writer!: ReportWriter;

  /** Writes the report of the night. */
  override async run(ctx: SchedulerContext): Promise<{ pid: number }> {
    await this._writer.write(ctx);
    return { pid: process.pid };
  }
}
