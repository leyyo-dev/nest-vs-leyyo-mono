import { Input, InjectLogger, Output, type Logger } from '@leyyo/core';
import { Listener, OnEvent } from '@leyyo/broker';
import { OrderPlacedDto } from '../shop/order-placed.dto.ts';
import { ORDER_PLACED } from '../shop/topics.ts';

/** Takes the bikes of a placed order off the shelf. */
@Listener({ purpose: 'shelf', fromBeginning: true })
export class OrderPlacedListener {
  @InjectLogger()
  private accessor _log!: Logger;

  /** Handles a placed order; its data is checked by `OrderPlacedDto` before. */
  @OnEvent(ORDER_PLACED)
  @Input(OrderPlacedDto)
  @Output('undefined')
  placed(data: OrderPlacedDto): void {
    this._log.info('taking bikes off the shelf', { order: data });
  }
}
