import { Inject, Input, Output } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { OnMessage, WsController } from '@leyyo/websocket';
import { OrderQueryDto } from './order-query.dto.ts';
import { OrderDto, type Order } from './order.dto.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over WebSocket. */
@WsController()
export class OrdersSocket {
  @Inject(OrderService)
  private accessor _orders!: OrderService;

  /** Where an order is. */
  @OnMessage('orders.track')
  @Public()
  @Input(OrderQueryDto)
  @Output(OrderDto)
  track(input: OrderQueryDto): Order {
    return this._orders.find(input.sku, 'orders.ws');
  }
}
