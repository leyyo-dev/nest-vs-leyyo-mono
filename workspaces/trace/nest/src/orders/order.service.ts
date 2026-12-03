import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { CheckoutDto, Placed } from './checkout.dto.ts';
import { CheckoutFailedError } from './checkout-failed.error.ts';
import { StockStore } from './stock.store.ts';

/** The orders of the shop: a checkout reserves the bike in the stock. */
@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(private readonly stock: StockStore) {}

  /** The checkout as it should be written: the store's error is the cause of the service's. */
  async place(orderId: string, notify: string, order: CheckoutDto): Promise<Placed> {
    this.logger.log({ msg: 'reserving stock', orderId, sku: order.sku });
    try {
      await this.stock.reserve(order.sku, order.quantity);
    } catch (error) {
      throw new CheckoutFailedError({ orderId, notify, customer: order }, { cause: error });
    }
    return { orderId, status: 'placed' };
  }

  /** The cause forgotten: a new error, the caught one dropped. */
  async placeBare(orderId: string, notify: string, order: CheckoutDto): Promise<Placed> {
    try {
      await this.stock.reserve(order.sku, order.quantity);
    } catch {
      throw new CheckoutFailedError({ orderId, notify, customer: order });
    }
    return { orderId, status: 'placed' };
  }

  /** The failure turned into an HTTP exception of status 500, with its cause, as the docs show. */
  async placeBroken(orderId: string, order: CheckoutDto): Promise<Placed> {
    try {
      await this.stock.reserve(order.sku, order.quantity);
    } catch (error) {
      throw new InternalServerErrorException('Checkout failed: the stock store is unreachable', {
        cause: error,
      });
    }
    return { orderId, status: 'placed' };
  }

  /** The failure turned into an HTTP exception of status 503. */
  async placePaused(orderId: string, order: CheckoutDto): Promise<Placed> {
    try {
      await this.stock.reserve(order.sku, order.quantity);
    } catch (error) {
      throw new ServiceUnavailableException('Checkout is paused: the stock store is unreachable', {
        cause: error,
      });
    }
    return { orderId, status: 'placed' };
  }
}
