import { Injectable } from '@nestjs/common';
import { OnOneInstance, WithoutOverlapping } from '@nestjs/locks';
import { Cron } from '@nestjs/schedule';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

/**
 * The nightly report as the locks chapter of the NestJS documentation writes a job that must run
 * once: `@OnOneInstance()` (one pod owns the job on a lease) and `@WithoutOverlapping()` (no run
 * on top of a run, on any pod), with the key set as the documentation advises for a job that must
 * never run twice.
 */
@Injectable()
export class NightlyReportJob {
  constructor(private readonly report: ReportService) {}

  /** Writes the report of the night. */
  @Cron(SAMPLE.pattern, { name: 'nightly-report', timeZone: 'Europe/Istanbul' })
  @OnOneInstance({ key: 'velo:nightly-report' })
  @WithoutOverlapping()
  async run(): Promise<void> {
    await this.report.write(this.report.night());
  }
}
