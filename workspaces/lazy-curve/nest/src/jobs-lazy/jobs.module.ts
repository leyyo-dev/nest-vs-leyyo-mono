import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PingController } from '../ping.controller.ts';
import { RemindersJob } from './reminders.job.ts';
import { PayoutsJob } from './payouts.job.ts';
import { DailyReportJob } from './daily-report.job.ts';
import { WeeklyExportJob } from './weekly-export.job.ts';

/**
 * The four jobs on `@nestjs/schedule`; each run loads its area's module through `LazyModuleLoader`.
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [PingController],
  providers: [RemindersJob, PayoutsJob, DailyReportJob, WeeklyExportJob],
})
export class JobsModule {}
