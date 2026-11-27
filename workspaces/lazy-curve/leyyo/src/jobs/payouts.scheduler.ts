import { catalog, container } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import type { BillingService } from '../areas/billing.service.ts';

/**
 * Every hour: the payouts of the partner shops. The class is light, as its decorator runs at start;
 * the billing service and stripe are a unit, resolved by the first run.
 */
@Scheduler({ pattern: '0 * * * *', description: 'the payouts of the partner shops' })
export class PayoutsScheduler extends BaseScheduler<{ result: string }> {
  /** Resolves the service of the unit, then runs it. */
  override async run(): Promise<{ result: string }> {
    const service = (await catalog.resolve('velo.shop.BillingService')) as typeof BillingService;
    return { result: container.get(service).invoice(1250) };
  }
}
