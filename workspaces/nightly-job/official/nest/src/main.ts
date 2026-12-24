// The entry point of the other NestJS rows with `@nestjs/locks`, the official package: the
// `LocksModule` with its defaults (a 30 s lease) and the application's lock store in PostgreSQL.
import { Module } from '@nestjs/common';
import { LocksModule } from '@nestjs/locks';
import { ScheduleModule } from '@nestjs/schedule';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DatabaseModule } from './database.module.ts';
import { NightlyReportJob } from './nightly-report.job.ts';
import { PostgresLockStore } from './postgres-lock.store.ts';
import { ReportService } from './report.service.ts';

@Module({
  imports: [ScheduleModule.forRoot(), LocksModule.forRoot(), DatabaseModule],
  providers: [PostgresLockStore, ReportService, NightlyReportJob],
})
class AppModule {}

await bootstrap(AppModule);
