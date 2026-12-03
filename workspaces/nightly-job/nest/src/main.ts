// The entry point as the task scheduling chapter of the NestJS documentation sets it up:
// `ScheduleModule.forRoot()` and a `@Cron` method with a time zone. Every replica runs this entry.
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { NightlyReportJob } from './nightly-report.job.ts';
import { ReportService } from './report.service.ts';

@Module({
  imports: [ScheduleModule.forRoot(), DatabaseModule],
  providers: [ReportService, NightlyReportJob],
})
class AppModule {}

await bootstrap(AppModule);
