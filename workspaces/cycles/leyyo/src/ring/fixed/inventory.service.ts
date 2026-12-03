import { Inject, Injectable, lazyRef } from '@leyyo/core';
import { RESERVED_BIKE_IDS } from '../../shop/order-data.ts';
import { OrdersService } from './orders.service.ts';

/** The stock of the web shop; what is held back for an order depends on the order's bike. */
@Injectable()
export class InventoryService {
  @Inject(lazyRef(() => OrdersService))
  private accessor _orders!: OrdersService;

  /** The value held back for an order: its total when its bike is reserved, else nothing. */
  heldCentsOf(orderId: string): number {
    const order = this._orders.getOrder(orderId);
    return RESERVED_BIKE_IDS.includes(order.bikeId) ? order.totalCents : 0;
  }
}
