import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';

/** Invoices of rentals, with the Stripe SDK; the client is made, no call leaves the process. */
@Injectable()
export class BillingService {
  private readonly _stripe = new Stripe(process.env['STRIPE_SECRET_KEY'] ?? 'not-set');

  /** An invoice line of `amountCents`. */
  invoice(amountCents: number): string {
    const api: unknown = this._stripe.getApiField('version');
    return `invoice of ${(amountCents / 100).toFixed(2)} EUR, Stripe API ${String(api)}`;
  }
}
