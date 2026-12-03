import { Injectable, InternalServerError, PaymentRequiredError } from '@leyyo/core';
import type { ChargeRecord, LedgerRecord } from './charge-record.ts';

/** How long the payment provider takes to answer a charge. */
const PROVIDER_MS = 400;

/**
 * The payment provider and the books of the shop, in memory: every charge that reached the
 * provider is counted, so the scenarios see a double charge as `charges: 2`.
 */
@Injectable()
export class Ledger {
  private _charges = 0;
  private _refunds = 0;
  private _mode = 'up';

  /** What was booked so far. */
  get record(): LedgerRecord {
    return { charges: this._charges, refunds: this._refunds };
  }

  /**
   * How the provider answers the next charge only: `declined` refuses the card (402), `down`
   * fails before the card is charged (500), `late` charges the card and fails afterwards (500).
   */
  setMode(mode: string): void {
    this._mode = mode;
  }

  /** Charges the card: the provider takes its time, then the charge is booked. */
  async charge(orderId: string, amountCents: number): Promise<ChargeRecord> {
    const mode = this._mode;
    this._mode = 'up';
    await new Promise((resolve) => {
      setTimeout(resolve, PROVIDER_MS);
    });
    if (mode === 'declined') {
      throw new PaymentRequiredError('The card was declined');
    }
    if (mode === 'down') {
      throw new InternalServerError('The payment provider is down');
    }
    this._charges++;
    if (mode === 'late') {
      throw new InternalServerError('The charge was made, its booking failed');
    }
    return { id: `ch_${String(this._charges)}`, orderId, amountCents };
  }

  /** Pays an amount back. */
  refund(orderId: string, amountCents: number): ChargeRecord {
    this._refunds++;
    return { id: `re_${String(this._refunds)}`, orderId, amountCents };
  }
}
