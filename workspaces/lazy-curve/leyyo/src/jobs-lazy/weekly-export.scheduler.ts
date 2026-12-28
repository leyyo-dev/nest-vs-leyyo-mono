import { container, Fqn } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every Monday at 03:00: the export of the bikes. A lazy job (`scheduler.lazy`, `units.ts`): this file, its service
 * and the package are imported by the first run, never at start; the declaration is in the unit
 * file, so `@Scheduler()` takes no options.
 */
@Fqn(FQN)
@Scheduler()
export class WeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(AdminService).bikes() };
  }
}
