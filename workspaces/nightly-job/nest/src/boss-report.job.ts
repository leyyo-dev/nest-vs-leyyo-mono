import { Injectable } from '@nestjs/common';
import { CronJob } from '@wavezync/nestjs-pgboss';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

/** The nightly report as a cron job of pg-boss: the schedule and its jobs live in PostgreSQL. */
@Injectable()
export class BossReportJob {
  constructor(private readonly report: ReportService) {}

  /** Writes the report of the night; pg-boss gave the job to this pod. */
  @CronJob('nightly-report', SAMPLE.pattern, { tz: 'Europe/Istanbul' })
  async run(): Promise<void> {
    await this.report.write(this.report.night());
  }
}
