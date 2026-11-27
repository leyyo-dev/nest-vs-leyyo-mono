import { Injectable } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';
import { Cron } from '@nestjs/schedule';

/**
 * Every Monday at 03:00: the export of the bikes; the run loads the admin module (and exceljs)
 * through `LazyModuleLoader`.
 */
@Injectable()
export class WeeklyExportJob {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the module on the first run (cached after it), then runs its service. */
  @Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
  async export(): Promise<void> {
    const { AdminModule } = await import('../lazy/admin.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => AdminModule);
    const { AdminService } = await import('../areas/admin.service.js');
    await moduleRef.get(AdminService).bikes();
  }
}
