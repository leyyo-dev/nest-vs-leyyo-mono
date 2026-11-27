import { container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { BillingService } from '../areas/billing.service.ts';

/**
 * Every hour: the payouts of the partner shops. The plain way: the job imports its service, and
 * with it stripe, at the top, so both load at start with the class.
 */
@Scheduler({ pattern: '0 * * * *', description: 'the payouts of the partner shops' })
export class PayoutsScheduler extends BaseScheduler<{ result: string }> {
  /** Runs the service. */
  override run(): Promise<{ result: string }> {
    return Promise.resolve({ result: container.get(BillingService).invoice(1250) });
  }
}
