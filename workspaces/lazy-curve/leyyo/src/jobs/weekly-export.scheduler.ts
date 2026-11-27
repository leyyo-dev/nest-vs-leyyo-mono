import { catalog, container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { AdminService } from '../areas/admin.service.ts';

/**
 * Every Monday at 03:00: the export of the bikes. The class is light, as its decorator runs at
 * start; the admin service and exceljs are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes' })
export class WeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Resolves the service of the unit, then runs it. */
  override async run(): Promise<{ result: string }> {
    const service = (await catalog.resolve('velo.shop.AdminService')) as typeof AdminService;
    return { result: await container.get(service).bikes() };
  }
}
