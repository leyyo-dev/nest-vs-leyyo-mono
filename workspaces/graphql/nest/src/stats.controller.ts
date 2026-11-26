import { Controller, Delete, Get } from '@nestjs/common';
import type { BookStats } from '@leyyo/nest-vs-leyyo-shared';
import { OrderStore } from './order-store.ts';

/** The counters of the store, for the scenario suite. */
@Controller('stats')
export class StatsController {
  constructor(private readonly _store: OrderStore) {}

  /** The counters so far. */
  @Get()
  read(): BookStats {
    return this._store.stats;
  }

  /** Sets the counters back to zero. */
  @Delete()
  reset(): void {
    this._store.reset();
  }
}
