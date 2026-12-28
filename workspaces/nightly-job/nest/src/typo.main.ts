// The entry point of `main.ts` with the job whose time zone has a typing mistake.
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { ReportService } from './report.service.ts';
import { TypoReportJob } from './typo-report.job.ts';

@Module({
  imports: [ScheduleModule.forRoot(), DatabaseModule],
  providers: [ReportService, TypoReportJob],
})
class AppModule {}

await bootstrap(AppModule);
