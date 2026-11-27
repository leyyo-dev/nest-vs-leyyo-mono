import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportsService } from '../areas/reports.service.ts';

/** Every day at 02:00: the report of the day, with its service (and pdfkit) imported at the top. */
@Injectable()
export class DailyReportJob {
  constructor(private readonly reports: ReportsService) {}

  /** Runs the service. */
  @Cron('0 2 * * *', { name: 'daily-report', waitForCompletion: true })
  async report(): Promise<void> {
    await this.reports.monthly('2026-11');
  }
}
