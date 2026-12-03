// The entry point of `main.ts` with `waitForCompletion: true` on the `@Cron` method.
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { ReportService } from './report.service.ts';
import { WaitingReportJob } from './waiting-report.job.ts';

@Module({
  imports: [ScheduleModule.forRoot(), DatabaseModule],
  providers: [ReportService, WaitingReportJob],
})
class AppModule {}

await bootstrap(AppModule);
