import {
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type WsResponse,
} from '@nestjs/websockets';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over WebSocket; the module binds the guard. */
@WebSocketGateway({ path: '/ws' })
export class StockGateway {
  /** Whether a bike is in stock. */
  @SubscribeMessage('stock.read')
  read(@MessageBody() query: { bikeId: string }): WsResponse<StockRecord> {
    return { event: 'stock.read', data: { bikeId: query.bikeId, isInStock: true } };
  }
}
