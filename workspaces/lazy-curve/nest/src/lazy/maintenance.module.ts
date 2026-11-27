import { Module } from '@nestjs/common';
import { MaintenanceService } from '../areas/maintenance.service.ts';

/** The maintenance area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [MaintenanceService] })
export class MaintenanceModule {}
