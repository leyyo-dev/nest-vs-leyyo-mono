import { Input, Output } from '@leyyo/core';
import { Public } from '@leyyo/security';
import { OnMessage, WsController } from '@leyyo/websocket';
import { StockDto, StockQueryDto } from '../shop/stock.dto.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over WebSocket. */
@WsController()
export class StockSocket {
  /** Whether a bike is in stock. */
  @OnMessage('stock.read')
  @Public()
  @Input(StockQueryDto)
  @Output(StockDto)
  read(input: StockQueryDto): StockRecord {
    return { bikeId: input.bikeId, isInStock: true };
  }
}
