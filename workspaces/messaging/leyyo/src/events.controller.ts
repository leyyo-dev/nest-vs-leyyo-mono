import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { EventLog } from './event-log.ts';
import { OrderProducer } from './order.producer.ts';
import { OrderPlacedDto } from './shop-events.dto.ts';

/** Publishes the shop's events over HTTP and shows what its listeners saw. */
@Controller({ path: '/events' })
@Public()
export class EventsController {
  @Inject(OrderProducer)
  private accessor _producer!: OrderProducer;
  @Inject(EventLog)
  private accessor _log!: EventLog;

  /** Publishes a placed order, in the call of this request (its `Correlation-Id`). */
  @Post('/orders')
  @Input(OrderPlacedDto)
  @Output('undefined')
  async placed(input: OrderPlacedDto): Promise<void> {
    await this._producer.placed(input, { key: input.bikeId });
  }

  /** What the listeners saw so far. */
  @Get('/seen')
  @NoInput()
  @Output('unknown')
  seen(): EventLog {
    return this._log;
  }
}
