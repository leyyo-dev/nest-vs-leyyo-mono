import { Fqn, Input } from '@leyyo/core';
import { Producer, Publish, published, type ProduceOptions } from '@leyyo/broker';
import { InvoiceIssued } from './invoice-issued.ts';
import { FQN } from '../../shop/namespace.ts';

/** Publishes the events of the invoices. */
@Producer()
@Fqn(FQN.of('unnamed.InvoiceProducer'))
export class InvoiceProducer {
  /** Publishes an issued invoice. */
  @Publish('shop.invoice-issued')
  @Input(InvoiceIssued)
  issued(data: InvoiceIssued, options?: ProduceOptions): Promise<void> {
    return published(data, options);
  }
}
