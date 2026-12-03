import { HttpException, Injectable, InternalServerErrorException } from '@nestjs/common';
import type { Charge, Ledger } from './charge.ts';

/** How long the payment provider takes to answer a charge. */
const PROVIDER_MS = 400;

/**
 * The payment provider and the books of the shop, in memory: every charge that reached the
 * provider is counted, so the scenarios see a double charge as `charges: 2`.
 */
@Injectable()
export class LedgerService {
  private charges = 0;
  private refunds = 0;
  private mode = 'up';

  /** What was booked so far. */
  read(): Ledger {
    return { charges: this.charges, refunds: this.refunds };
  }

  /**
   * How the provider answers the next charge only: `declined` refuses the card (402), `down`
   * fails before the card is charged (500), `late` charges the card and fails afterwards (500).
   */
  setMode(mode: string): void {
    this.mode = mode;
  }

  /** Charges the card: the provider takes its time, then the charge is booked. */
  async charge(orderId: string, amountCents: number): Promise<Charge> {
    const mode = this.mode;
    this.mode = 'up';
    await new Promise((resolve) => {
      setTimeout(resolve, PROVIDER_MS);
    });
    if (mode === 'declined') {
      throw new HttpException('The card was declined', 402);
    }
    if (mode === 'down') {
      throw new InternalServerErrorException('The payment provider is down');
    }
    this.charges++;
    if (mode === 'late') {
      throw new InternalServerErrorException('The charge was made, its booking failed');
    }
    return { id: `ch_${String(this.charges)}`, orderId, amountCents };
  }

  /** Pays an amount back. */
  refund(orderId: string, amountCents: number): Charge {
    this.refunds++;
    return { id: `re_${String(this.refunds)}`, orderId, amountCents };
  }
}
