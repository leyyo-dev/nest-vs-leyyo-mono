import { Controller, Get, Module } from '@nestjs/common';
import { MaintenanceService } from '../areas/maintenance.service.ts';

/** `GET /maintenance`: the maintenance area (croner). */
@Controller('maintenance')
class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  /** Asks the service of the area. */
  @Get()
  next(): string {
    return this.maintenance.next();
  }
}

/** The maintenance area, imported by the application module. */
@Module({ controllers: [MaintenanceController], providers: [MaintenanceService] })
export class MaintenanceModule {}
