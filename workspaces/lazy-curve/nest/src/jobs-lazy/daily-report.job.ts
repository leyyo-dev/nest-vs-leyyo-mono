import { Injectable } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';
import { Cron } from '@nestjs/schedule';

/**
 * Every day at 02:00: the report of the day; the run loads the reports module (and pdfkit) through
 * `LazyModuleLoader`.
 */
@Injectable()
export class DailyReportJob {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the module on the first run (cached after it), then runs its service. */
  @Cron('0 2 * * *', { name: 'daily-report', waitForCompletion: true })
  async report(): Promise<void> {
    const { ReportsModule } = await import('../lazy/reports.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ReportsModule);
    const { ReportsService } = await import('../areas/reports.service.js');
    await moduleRef.get(ReportsService).monthly('2026-11');
  }
}
