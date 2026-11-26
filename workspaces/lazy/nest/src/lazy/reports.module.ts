import { Module } from '@nestjs/common';
import { ReportsService } from '../areas/reports.service.ts';

/** The reports area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [ReportsService] })
export class ReportsModule {}
