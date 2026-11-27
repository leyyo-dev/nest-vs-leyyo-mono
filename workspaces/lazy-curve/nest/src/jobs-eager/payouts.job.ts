import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BillingService } from '../areas/billing.service.ts';

/**
 * Every hour: the payouts of the partner shops, with its service (and stripe) imported at the top.
 */
@Injectable()
export class PayoutsJob {
  constructor(private readonly billing: BillingService) {}

  /** Runs the service. */
  @Cron('0 * * * *', { name: 'payouts', waitForCompletion: true })
  payout(): void {
    this.billing.invoice(1250);
  }
}
