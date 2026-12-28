import { container, Fqn, Lazy } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { NotificationsService } from '../areas/notifications.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every ten minutes: the reminders of the bikes due back. A job marked `@Lazy()`: `leyyo extract` writes
 * its options into `src/leyyo/gen/lazy.ts`; this file, its service and the package load on its first
 * run.
 */
@Fqn(FQN)
@Lazy()
@Scheduler({ pattern: '*/10 * * * *', description: 'the reminders of the bikes due back' })
export class RemindersScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override async run(): Promise<{ result: string }> {
    return { result: await container.get(NotificationsService).remind('rider@velo.example') };
  }
}
