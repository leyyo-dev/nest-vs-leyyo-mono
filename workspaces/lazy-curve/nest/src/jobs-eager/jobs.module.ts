import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PingController } from '../ping.controller.ts';
import { NotificationsService } from '../areas/notifications.service.ts';
import { BillingService } from '../areas/billing.service.ts';
import { ReportsService } from '../areas/reports.service.ts';
import { AdminService } from '../areas/admin.service.ts';
import { RemindersJob } from './reminders.job.ts';
import { PayoutsJob } from './payouts.job.ts';
import { DailyReportJob } from './daily-report.job.ts';
import { WeeklyExportJob } from './weekly-export.job.ts';

/** The four jobs on `@nestjs/schedule`, as its documentation sets them up: `@Cron` on providers. */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [PingController],
  providers: [
    RemindersJob,
    PayoutsJob,
    DailyReportJob,
    WeeklyExportJob,
    NotificationsService,
    BillingService,
    ReportsService,
    AdminService,
  ],
})
export class JobsModule {}
