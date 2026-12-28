import { container, Fqn, Lazy } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { BillingService } from '../areas/billing.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/**
 * Every hour: the payouts of the partner shops. A job marked `@Lazy()`: `leyyo extract` writes
 * its options into `src/leyyo/gen/lazy.ts`; this file, its service and the package load on its first
 * run.
 */
@Fqn(FQN)
@Lazy()
@Scheduler({ pattern: '0 * * * *', description: 'the payouts of the partner shops' })
export class PayoutsScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override run(): Promise<{ result: string }> {
    return Promise.resolve({ result: container.get(BillingService).invoice(1250) });
  }
}
