import { Controller, Get, Module } from '@nestjs/common';
import { BackupsService } from '../areas/backups.service.ts';

/** `GET /backups`: the backups area (fflate). */
@Controller('backups')
class BackupsController {
  constructor(private readonly backups: BackupsService) {}

  /** Asks the service of the area. */
  @Get()
  pack(): string {
    return this.backups.pack();
  }
}

/** The backups area, imported by the application module. */
@Module({ controllers: [BackupsController], providers: [BackupsService] })
export class BackupsModule {}
