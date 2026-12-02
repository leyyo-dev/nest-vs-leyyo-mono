import { lazyEntry } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { AdminService } from '../areas/admin.service.ts';

/** The service of the admin unit, imported by the first run that asks for it. */
const admin = lazyEntry<AdminService>('velo.shop.AdminService');

/**
 * Every Monday at 03:00: the export of the bikes. The class is light, as its decorator runs at
 * start; the admin service and exceljs are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes' })
export class WeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Loads the unit on the first run, then runs its service. */
  override async run(): Promise<{ result: string }> {
    return { result: await (await admin.get()).bikes() };
  }
}
