import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

/** The nightly report with `waitForCompletion`, the option of `@Cron` against a run on a run. */
@Injectable()
export class WaitingReportJob {
  constructor(private readonly report: ReportService) {}

  /** Writes the report of the night. */
  @Cron(SAMPLE.pattern, {
    name: 'nightly-report',
    timeZone: 'Europe/Istanbul',
    waitForCompletion: true,
  })
  async run(): Promise<void> {
    await this.report.write(this.report.night());
  }
}
