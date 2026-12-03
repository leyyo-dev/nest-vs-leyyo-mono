import { Inject, NoInput, Output } from '@leyyo/core';
import { Delete, Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BookStats } from '@leyyo/nest-vs-leyyo-shared';
import { OrderStore } from './order-store.ts';

/** The counters of the store, for the scenario suite. */
@Controller({ path: '/stats' })
@Public()
export class StatsController {
  @Inject(OrderStore)
  private accessor _store!: OrderStore;

  /** The counters so far. */
  @Get()
  @NoInput()
  @Output('unknown')
  read(): BookStats {
    return this._store.stats;
  }

  /** Sets the counters back to zero. */
  @Delete()
  @NoInput()
  @Output('undefined')
  reset(): void {
    this._store.reset();
  }
}
