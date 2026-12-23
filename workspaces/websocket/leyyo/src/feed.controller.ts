import { Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { wsServer } from '@leyyo/websocket';
import { FeedProbeDto, OrderDto, type FeedProbe } from './feed.dto.ts';
import { orderEvents } from './order-events.ts';

/** `POST /orders` emits an order on the source; `GET /probe/feed` reads what the feed holds. */
@Controller({ path: '/' })
@Public()
export class FeedController {
  /** Emits the order on the source of the feed. */
  @Post('/orders')
  @Input(OrderDto)
  @Output('undefined')
  add(input: OrderDto): void {
    orderEvents.emit('order', { text: input.text });
  }

  /** The listeners of the order source and the open connections. */
  @Get('/probe/feed')
  @Output(FeedProbeDto)
  feed(): FeedProbe {
    return { listeners: orderEvents.listenerCount('order'), connections: wsServer.size };
  }
}
