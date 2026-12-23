import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsString } from 'class-validator';
import { NewsGateway } from './news.gateway.ts';
import { orderEvents } from './order-events.ts';

/** `POST /orders`: an order for the feed. */
export class OrderDto {
  @IsString() text: string;
}

/** `POST /orders` emits an order on the source; `GET /probe/feed` reads what the feed holds. */
@Controller()
export class FeedController {
  constructor(private readonly _gateway: NewsGateway) {}

  /** Emits the order on the source of the feed. */
  @Post('orders')
  add(@Body() input: OrderDto): void {
    orderEvents.emit('order', { text: input.text });
  }

  /** The listeners of the order source and the open connections. */
  @Get('probe/feed')
  feed(): { listeners: number; connections: number } {
    return {
      listeners: orderEvents.listenerCount('order'),
      connections: this._gateway.connections,
    };
  }
}
