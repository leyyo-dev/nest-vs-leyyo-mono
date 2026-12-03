import { Processor, WorkerHost } from '@nestjs/bullmq';
import { RECEIPTS } from '../shop/env.ts';
import { Seen } from '../shop/seen.ts';

/** Sends the receipt of an order; here it only counts the job. */
@Processor(RECEIPTS)
export class ReceiptProcessor extends WorkerHost {
  constructor(private readonly seen: Seen) {
    super();
  }

  /** One try of a job. */
  process(): Promise<void> {
    this.seen.jobs += 1;
    return Promise.resolve();
  }
}
