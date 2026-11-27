import { container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { AdminService } from '../areas/admin.service.ts';

/**
 * Every Monday at 03:00: the export of the bikes. The plain way: the job imports its service, and
 * with it exceljs, at the top, so both load at start with the class.
 */
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes' })
export class WeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(AdminService).bikes() };
  }
}
