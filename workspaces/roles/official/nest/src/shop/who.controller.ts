import { Controller, Get, Post } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { constructed } from './constructions.ts';
import { Journal } from './journal.ts';
import type { WhoReport } from './who-report.ts';
import { OrdersService } from './orders.service.ts';

/** Who the services below the handler see as the current user; any signed-in caller. */
@Controller('who')
@Can.Anyone()
export class WhoController {
  constructor(
    private readonly orders: OrdersService,
    private readonly journal: Journal,
  ) {
    constructed('WhoController');
  }

  /** The user, read two levels deep. */
  @Get('deep')
  deep(): string {
    return this.orders.mine();
  }

  /** The user, read after a timer and a promise chain. */
  @Get('later')
  later(): Promise<string> {
    return this.orders.later();
  }

  /** Places an order: the event handler notes who, and so does a timer after the answer. */
  @Post('orders')
  async place(): Promise<string> {
    await this.orders.place('order-1');
    this.orders.afterAnswer(this.journal.timers);
    return 'placed';
  }

  /** What the event handler, the job and the late timer saw. */
  @Get('report')
  report(): WhoReport {
    return this.journal;
  }
}
