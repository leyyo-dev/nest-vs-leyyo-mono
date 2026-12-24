// The entry of `main.ts` with the lock store forgotten: `LocksModule` falls back to its store in
// memory. `LOCKS_ALLOW_MEMORY=true` sets `allowInMemoryStorage`, the option that lets it start so
// in production.
import { Module } from '@nestjs/common';
import { LocksModule } from '@nestjs/locks';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { NightlyReportJob } from './nightly-report.job.ts';
import { ReportService } from './report.service.ts';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    LocksModule.forRoot({ allowInMemoryStorage: process.env['LOCKS_ALLOW_MEMORY'] === 'true' }),
    DatabaseModule,
  ],
  providers: [ReportService, NightlyReportJob],
})
class AppModule {}

await bootstrap(AppModule);
