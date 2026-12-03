import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportService } from './report.service.ts';

/** The nightly report with a typing mistake in its time zone. */
@Injectable()
export class TypoReportJob {
  constructor(private readonly report: ReportService) {}

  /** Writes the report of the night. */
  @Cron('0 2 * * *', { name: 'nightly-report', timeZone: 'Europe/Istanbull' })
  async run(): Promise<void> {
    await this.report.write(this.report.night());
  }
}
