// The community row: the report as a cron job of pg-boss through `@wavezync/nestjs-pgboss`, on the
// same PostgreSQL; no `@nestjs/schedule`.
import { Module } from '@nestjs/common';
import { PgBossModule } from '@wavezync/nestjs-pgboss';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { BossReportJob } from './boss-report.job.ts';
import { DATABASE } from './database.ts';
import { DatabaseModule } from './database.module.ts';
import { ReportService } from './report.service.ts';
import { SAMPLE } from './sample.ts';

@Module({
  imports: [
    DatabaseModule,
    PgBossModule.forRootAsync({
      useFactory: () => ({ ...DATABASE, schema: SAMPLE.boss }),
    }),
  ],
  providers: [ReportService, BossReportJob],
})
class AppModule {}

await bootstrap(AppModule);
