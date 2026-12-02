import { lazyEntry } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { BillingService } from '../areas/billing.service.ts';

/** The service of the billing unit, imported by the first run that asks for it. */
const billing = lazyEntry<BillingService>('velo.shop.BillingService');

/**
 * Every hour: the payouts of the partner shops. The class is light, as its decorator runs at start;
 * the billing service and stripe are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 * * * *', description: 'the payouts of the partner shops' })
export class PayoutsScheduler extends BaseScheduler<{ result: string }> {
  /** Loads the unit on the first run, then runs its service. */
  override async run(): Promise<{ result: string }> {
    return { result: (await billing.get()).invoice(1250) };
  }
}
