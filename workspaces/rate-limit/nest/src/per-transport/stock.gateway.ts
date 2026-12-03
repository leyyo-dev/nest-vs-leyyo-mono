import { UseGuards } from '@nestjs/common';
import {
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type WsResponse,
} from '@nestjs/websockets';
import type { StockRecord } from '../shop/stock-record.ts';
import { WsThrottlerGuard } from './ws-throttler.guard.ts';

/** The stock of the shop over WebSocket, behind the guard of the Websockets section. */
@WebSocketGateway({ path: '/ws' })
@UseGuards(WsThrottlerGuard)
export class StockGateway {
  /** Whether a bike is in stock. */
  @SubscribeMessage('stock.read')
  read(@MessageBody() query: { bikeId: string }): WsResponse<StockRecord> {
    return { event: 'stock.read', data: { bikeId: query.bikeId, isInStock: true } };
  }
}
