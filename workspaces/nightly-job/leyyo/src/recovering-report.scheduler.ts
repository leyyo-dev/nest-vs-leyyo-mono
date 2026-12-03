import { config, Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler, type SchedulerContext } from '@leyyo/scheduler';
import { ReportWriter } from './report.writer.ts';
import { SampleConfig } from './sample.config.ts';

/**
 * The nightly report as a job that may run twice: a run whose pod died is taken over by another
 * pod, and a night missed while no pod ran is run once at the next start.
 */
@Scheduler({
  pattern: () => config.get(SampleConfig).pattern,
  timezone: 'Europe/Istanbul',
  delivery: 'at-least-once',
  misfirePolicy: 'run-once',
  description: 'the nightly sales report, made up for',
})
export class RecoveringReportScheduler extends BaseScheduler<{ pid: number }> {
  @Inject(ReportWriter)
  private accessor _writer!: ReportWriter;

  /** Writes the report of the night. */
  override async run(ctx: SchedulerContext): Promise<{ pid: number }> {
    await this._writer.write(ctx);
    return { pid: process.pid };
  }
}
