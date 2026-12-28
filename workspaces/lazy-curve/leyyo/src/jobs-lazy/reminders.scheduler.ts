import { container, Fqn } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { NotificationsService } from '../areas/notifications.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every ten minutes: the reminders of the bikes due back. A lazy job (`scheduler.lazy`, `units.ts`): this file, its service
 * and the package are imported by the first run, never at start; the declaration is in the unit
 * file, so `@Scheduler()` takes no options.
 */
@Fqn(FQN)
@Scheduler()
export class RemindersScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(NotificationsService).remind('rider@velo.example') };
  }
}
