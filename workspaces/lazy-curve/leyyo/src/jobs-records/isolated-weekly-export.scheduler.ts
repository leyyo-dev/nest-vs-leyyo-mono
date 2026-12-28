import { container, Fqn, Isolated, Lazy } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every Monday at 03:00: the export of the bikes, as an isolated job (`@Lazy() @Isolated()`):
 * every run starts a worker that imports this file, the service and exceljs, runs once and is
 * terminated; the main thread never imports it.
 */
@Fqn(FQN)
@Lazy()
@Isolated()
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes, in a worker' })
export class IsolatedWeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service, in the worker. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(AdminService).bikes() };
  }
}
