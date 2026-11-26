import { Controller, Get, Module } from '@nestjs/common';
import { ReportsService } from '../areas/reports.service.ts';

/** `GET /reports`: the monthly report as a PDF. */
@Controller('reports')
class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Asks the service of the area. */
  @Get()
  monthly(): string | Promise<string> {
    return this.reports.monthly('2026-11');
  }
}

/** The reports area, imported by the application module. */
@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
