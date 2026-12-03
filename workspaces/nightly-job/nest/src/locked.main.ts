// The entry point of `main.ts` with what a team adds for more than one pod: a lock in PostgreSQL
// written by hand around the `@Cron` method.
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { LockedReportJob } from './locked-report.job.ts';
import { NightClaimService } from './night-claim.service.ts';
import { ReportService } from './report.service.ts';

@Module({
  imports: [ScheduleModule.forRoot(), DatabaseModule],
  providers: [ReportService, NightClaimService, LockedReportJob],
})
class AppModule {}

await bootstrap(AppModule);
