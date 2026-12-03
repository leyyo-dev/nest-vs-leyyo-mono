import { RateLimit } from '@leyyo/caller-limit';
import { Input, Output } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { OnMessage, WsController } from '@leyyo/websocket';
import { StockDto, StockQueryDto } from '../shop/stock.dto.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop, with the limit of the route itself, over WebSocket. */
@WsController()
export class StockSocket {
  /** Whether a bike is in stock. */
  @OnMessage('stock.read')
  @Public()
  @RateLimit({ points: 5, windowMs: 10_000 })
  @Input(StockQueryDto)
  @Output(StockDto)
  read(input: StockQueryDto): StockRecord {
    return { bikeId: input.bikeId, isInStock: true };
  }
}
