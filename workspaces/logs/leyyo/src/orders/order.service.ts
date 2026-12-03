import { BaseError, Inject, Injectable, InjectLogger, type Logger } from '@leyyo/core';
import { OutOfStockError } from '../stock/out-of-stock.error.ts';
import type { CheckoutDto, Placed } from './checkout.dto.ts';
import { CheckoutFailedError } from './checkout-failed.error.ts';
import { OrderProducer } from './order.producer.ts';
import { StockRemote } from './stock.remote.ts';

/** The orders of the shop: a checkout reserves the bikes in the stock service and tells the shop. */
@Injectable()
export class OrderService {
  @Inject(StockRemote)
  private accessor _stock!: StockRemote;
  @Inject(OrderProducer)
  private accessor _producer!: OrderProducer;
  @InjectLogger()
  private accessor _log!: Logger;

  /** Reserves the bikes, then publishes the placed order; a failure of the stock is its cause. */
  async place(order: CheckoutDto): Promise<Placed> {
    this._log.info('reserving stock', { order });
    const { reservationId } = await this._reserve(order);
    await this._producer.placed(
      { orderId: order.orderId, sku: order.sku, quantity: order.quantity, email: order.email },
      { key: order.orderId },
    );
    return { orderId: order.orderId, reservationId };
  }

  /** Too few bikes left is the answer of the stock service; every other failure is wrapped. */
  private async _reserve(order: CheckoutDto): Promise<{ reservationId: string }> {
    try {
      return await this._stock.reserve({
        sku: order.sku,
        quantity: order.quantity,
        email: order.email,
      });
    } catch (e) {
      if (e instanceof OutOfStockError || !(e instanceof BaseError || e instanceof Error)) {
        throw e;
      }
      throw CheckoutFailedError.from(e, { orderId: order.orderId, customer: order });
    }
  }
}
