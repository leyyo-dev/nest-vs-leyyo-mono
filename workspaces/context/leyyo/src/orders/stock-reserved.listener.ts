import { Inject, Input, Output } from '@leyyo/core';
import { Listener, OnEvent } from '@leyyo/broker';
import { STOCK_RESERVED } from '../shop/topics.ts';
import { Trail } from '../shop/trail.ts';
import { StockReservedDto } from '../stock/stock-reserved.dto.ts';

/** Hears what the stock service did for an order. */
@Listener({ purpose: 'orders', fromBeginning: true })
export class StockReservedListener {
  @Inject(Trail)
  private accessor _trail!: Trail;

  /** Bikes were held back. */
  @OnEvent(STOCK_RESERVED)
  @Input(StockReservedDto)
  @Output('undefined')
  reserved(): void {
    this._trail.note('orders.kafka');
  }
}
