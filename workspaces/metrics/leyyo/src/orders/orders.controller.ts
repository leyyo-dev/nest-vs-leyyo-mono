import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { OrderPlacedDto } from './order.dto.ts';
import { OrderProducer } from './order.producer.ts';
import { ReceiptDispatcher } from './receipt.dispatcher.ts';

/** The orders over HTTP. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(OrderProducer)
  private accessor _producer!: OrderProducer;
  @Inject(ReceiptDispatcher)
  private accessor _receipts!: ReceiptDispatcher;

  /** Places an order: publishes its event on Kafka and adds its receipt to the queue. */
  @Post()
  @Input(OrderPlacedDto)
  @Output('undefined')
  async place(input: OrderPlacedDto): Promise<void> {
    await this._producer.placed(input);
    await this._receipts.sendReceipt(input);
  }
}
