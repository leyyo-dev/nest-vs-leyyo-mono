import { Inject, Injectable, InjectLogger, type Logger } from '@leyyo/core';
import type { CheckoutDto, Placed } from './checkout.dto.ts';
import { CheckoutBrokenError } from './checkout-broken.error.ts';
import { CheckoutFailedError } from './checkout-failed.error.ts';
import { CheckoutPausedError } from './checkout-paused.error.ts';
import { StockStore } from './stock.store.ts';

/** The orders of the shop: a checkout reserves the bike in the stock. */
@Injectable()
export class OrderService {
  @Inject(StockStore)
  private accessor _stock!: StockStore;
  @InjectLogger()
  private accessor _log!: Logger;

  /** The checkout as it should be written: the store's error is the cause of the service's. */
  async place(order: CheckoutDto): Promise<Placed> {
    this._log.info('reserving stock', { orderId: order.orderId, sku: order.sku });
    try {
      await this._stock.reserve(order.sku, order.quantity);
    } catch (e) {
      throw CheckoutFailedError.from(e, { orderId: order.orderId, customer: order });
    }
    return { orderId: order.orderId, status: 'placed' };
  }

  /** The cause forgotten: a new error, the caught one dropped. */
  async placeBare(order: CheckoutDto): Promise<Placed> {
    try {
      await this._stock.reserve(order.sku, order.quantity);
    } catch {
      throw new CheckoutFailedError({ orderId: order.orderId, customer: order });
    }
    return { orderId: order.orderId, status: 'placed' };
  }

  /** The failure turned into an HTTP error of status 500. */
  async placeBroken(order: CheckoutDto): Promise<Placed> {
    try {
      await this._stock.reserve(order.sku, order.quantity);
    } catch (e) {
      throw CheckoutBrokenError.from(e, { orderId: order.orderId });
    }
    return { orderId: order.orderId, status: 'placed' };
  }

  /** The failure turned into an HTTP error of status 503. */
  async placePaused(order: CheckoutDto): Promise<Placed> {
    try {
      await this._stock.reserve(order.sku, order.quantity);
    } catch (e) {
      throw CheckoutPausedError.from(e, { orderId: order.orderId });
    }
    return { orderId: order.orderId, status: 'placed' };
  }
}
