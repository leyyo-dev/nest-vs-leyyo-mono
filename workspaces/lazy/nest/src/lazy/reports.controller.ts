import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /reports`: the monthly report as a PDF. */
@Controller('reports')
export class ReportsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the reports module on the first call (cached after it), then asks its service. */
  @Get()
  async monthly(): Promise<string> {
    const { ReportsModule } = await import('./reports.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ReportsModule);
    const { ReportsService } = await import('../areas/reports.service.js');
    return moduleRef.get(ReportsService).monthly('2026-11');
  }
}
