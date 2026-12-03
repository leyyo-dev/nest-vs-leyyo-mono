import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

/** Sends the sales report of the day every night at 02:00, by the clock of the shop. */
@Injectable()
export class NightlyReportJob {
  constructor(private readonly report: ReportService) {}

  /** Writes the report of the night. */
  @Cron(SAMPLE.pattern, { name: 'nightly-report', timeZone: 'Europe/Istanbul' })
  async run(): Promise<void> {
    await this.report.write(this.report.night());
  }
}
