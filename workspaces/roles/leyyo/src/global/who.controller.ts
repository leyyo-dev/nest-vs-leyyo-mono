import { Inject, NoInput, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Controller } from '@leyyo/server';
import { constructed } from '../shop/constructions.ts';
import { Journal } from '../shop/journal.ts';
import { OrdersService } from '../shop/orders.service.ts';

/** What the work outside the handlers saw as the user. */
interface WhoReport {
  readonly events: readonly string[];
  readonly jobs: readonly string[];
  readonly timers: readonly string[];
}

/** Who the services below the handler see as the current user; any signed-in caller. */
@Controller({ path: '/who' })
export class WhoController {
  @Inject(OrdersService)
  private accessor _orders!: OrdersService;
  @Inject(Journal)
  private accessor _journal!: Journal;

  private readonly _timers: string[] = [];

  constructor() {
    constructed('WhoController');
  }

  /** The user, read two levels deep. */
  @Get('/deep')
  @NoInput()
  @Output('string')
  deep(): string {
    return this._orders.mine();
  }

  /** The user, read after a timer and a promise chain. */
  @Get('/later')
  @NoInput()
  @Output('string')
  later(): Promise<string> {
    return this._orders.later();
  }

  /** Places an order: the event handler notes who, and so does a timer after the answer. */
  @Post('/orders')
  @NoInput()
  @Output('string')
  async place(): Promise<string> {
    await this._orders.place('order-1');
    this._orders.afterAnswer(this._timers);
    return 'placed';
  }

  /** What the event handler, the job and the late timer saw. */
  @Get('/report')
  @NoInput()
  @Output('unknown')
  report(): WhoReport {
    return { events: this._journal.events, jobs: this._journal.jobs, timers: this._timers };
  }
}
