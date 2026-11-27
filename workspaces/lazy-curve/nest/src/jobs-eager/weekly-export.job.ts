import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AdminService } from '../areas/admin.service.ts';

/**
 * Every Monday at 03:00: the export of the bikes, with its service (and exceljs) imported at the
 * top.
 */
@Injectable()
export class WeeklyExportJob {
  constructor(private readonly admin: AdminService) {}

  /** Runs the service. */
  @Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
  async export(): Promise<void> {
    await this.admin.bikes();
  }
}
