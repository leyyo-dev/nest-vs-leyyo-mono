import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PingController } from '../ping.controller.ts';
import { RemindersJob } from '../jobs-lazy/reminders.job.ts';
import { PayoutsJob } from '../jobs-lazy/payouts.job.ts';
import { DailyReportJob } from '../jobs-lazy/daily-report.job.ts';
import { WeeklyExportJob } from './weekly-export.job.ts';

/**
 * The jobs of `../jobs-lazy/jobs.module.ts` (`LazyModuleLoader`), except that the weekly export runs in
 * a Piscina pool.
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [PingController],
  providers: [RemindersJob, PayoutsJob, DailyReportJob, WeeklyExportJob],
})
export class JobsModule {}
