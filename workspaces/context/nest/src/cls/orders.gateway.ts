import type { IncomingMessage } from 'node:http';
import { UseInterceptors } from '@nestjs/common';
import {
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayConnection,
  type WsResponse,
} from '@nestjs/websockets';
import { ClsInterceptor } from 'nestjs-cls';
import type { OrderRecord } from '../shop/order.model.ts';
import { OrderService } from './order.service.ts';
import type { KnownSocket } from './shop-cls.module.ts';

/**
 * The orders of the shop over WebSocket. The gateway keeps the id and the language of the
 * upgrade request on the client, where the interceptor reads them for every message.
 */
@WebSocketGateway({ path: '/ws' })
@UseInterceptors(ClsInterceptor)
export class OrdersGateway implements OnGatewayConnection {
  constructor(private readonly orders: OrderService) {}

  /** Reads the id and the language of a new connection from its upgrade request. */
  handleConnection(client: KnownSocket, request: IncomingMessage): void {
    const given = request.headers['correlation-id'];
    if (typeof given === 'string' && given !== '') {
      client.correlationId = given;
    }
    const language = request.headers['accept-language']?.split(',')[0]?.trim();
    if (language !== undefined) {
      client.language = language;
    }
  }

  /** Where an order is. */
  @SubscribeMessage('orders.track')
  track(@MessageBody() query: { sku: string }): WsResponse<OrderRecord> {
    return { event: 'orders.track', data: this.orders.find(query.sku, 'orders.ws') };
  }
}
