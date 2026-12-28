import { container, Fqn } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { BillingService } from '../areas/billing.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every hour: the payouts of the partner shops. A lazy job (`scheduler.lazy`, `units.ts`): this file, its service
 * and the package are imported by the first run, never at start; the declaration is in the unit
 * file, so `@Scheduler()` takes no options.
 */
@Fqn(FQN)
@Scheduler()
export class PayoutsScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override run(): Promise<{ result: string }> {
    return Promise.resolve({ result: container.get(BillingService).invoice(1250) });
  }
}
