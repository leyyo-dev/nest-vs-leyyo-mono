import { container, Fqn, Lazy } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { AdminService } from '../areas/admin.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every Monday at 03:00: the export of the bikes. A job marked `@Lazy()`: `leyyo extract` writes
 * its options into `src/leyyo/gen/lazy.ts`; this file, its service and the package load on its first
 * run.
 */
@Fqn(FQN)
@Lazy()
@Scheduler({ pattern: '0 3 * * 1', description: 'the export of the bikes' })
export class WeeklyExportScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(AdminService).bikes() };
  }
}
