import { Injectable } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';
import { Cron } from '@nestjs/schedule';

/**
 * Every hour: the payouts of the partner shops; the run loads the billing module (and stripe)
 * through `LazyModuleLoader`.
 */
@Injectable()
export class PayoutsJob {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the module on the first run (cached after it), then runs its service. */
  @Cron('0 * * * *', { name: 'payouts', waitForCompletion: true })
  async payout(): Promise<void> {
    const { BillingModule } = await import('../lazy/billing.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => BillingModule);
    const { BillingService } = await import('../areas/billing.service.js');
    moduleRef.get(BillingService).invoice(1250);
  }
}
