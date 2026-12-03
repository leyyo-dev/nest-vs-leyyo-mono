import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { RESERVED_BIKE_IDS } from '../../shop/order-data.ts';
import type { WrapperType } from '../../shop/wrapper-type.ts';
import { OrdersService } from './orders.service.ts';

/** The stock of the web shop; what is held back for an order depends on the order's bike. */
@Injectable()
export class InventoryService {
  constructor(
    @Inject(forwardRef(() => OrdersService))
    private readonly orders: WrapperType<OrdersService>,
  ) {}

  /** The value held back for an order: its total when its bike is reserved, else nothing. */
  heldCentsOf(orderId: string): number {
    const order = this.orders.getOrder(orderId);
    return RESERVED_BIKE_IDS.includes(order.bikeId) ? order.totalCents : 0;
  }
}
