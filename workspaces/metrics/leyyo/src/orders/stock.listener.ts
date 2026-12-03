import { Inject, Input, Output } from '@leyyo/core';
import { Listener, OnEvent } from '@leyyo/broker';
import { Seen } from '../shop/seen.ts';
import { ORDER_PLACED } from '../shop/topics.ts';
import { OrderPlacedDto } from './order.dto.ts';

/** Takes the bikes of a placed order off the shelf. */
@Listener({ purpose: 'stock', fromBeginning: true })
export class StockListener {
  @Inject(Seen)
  private accessor _seen!: Seen;

  /** Handles a placed order. */
  @OnEvent(ORDER_PLACED)
  @Input(OrderPlacedDto)
  @Output('undefined')
  placed(data: OrderPlacedDto): void {
    this._seen.events += 1;
    this._seen.bikesSold += data.quantity;
  }
}
