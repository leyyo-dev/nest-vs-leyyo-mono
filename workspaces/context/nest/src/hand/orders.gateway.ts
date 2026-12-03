import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayConnection,
  type WsResponse,
} from '@nestjs/websockets';
import type { WebSocket } from 'ws';
import type { CallContext } from '../shop/call-context.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import { OrderService } from './order.service.ts';

/**
 * The orders of the shop over WebSocket. No middleware runs for a message, so the gateway keeps
 * the context of each connection from its upgrade request.
 */
@WebSocketGateway({ path: '/ws' })
export class OrdersGateway implements OnGatewayConnection {
  private readonly contexts = new WeakMap<WebSocket, CallContext>();

  constructor(private readonly orders: OrderService) {}

  /** Reads the id and the language of a new connection from its upgrade request. */
  handleConnection(client: WebSocket, request: IncomingMessage): void {
    const given = request.headers['correlation-id'];
    this.contexts.set(client, {
      correlationId: typeof given === 'string' && given !== '' ? given : randomUUID(),
      language: request.headers['accept-language']?.split(',')[0]?.trim(),
    });
  }

  /** Where an order is. */
  @SubscribeMessage('orders.track')
  track(
    @MessageBody() query: { sku: string },
    @ConnectedSocket() client: WebSocket,
  ): WsResponse<OrderRecord> {
    const context = this.contexts.get(client) ?? { correlationId: undefined };
    return { event: 'orders.track', data: this.orders.find(query.sku, 'orders.ws', context) };
  }
}
