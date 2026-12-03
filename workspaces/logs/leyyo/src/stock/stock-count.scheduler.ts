import { InjectLogger, type Logger } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';

/** Counts the stock every two seconds; it only writes its line. */
@Scheduler({ pattern: '*/2 * * * * *', description: 'the stock count of the shop' })
export class StockCountScheduler extends BaseScheduler<{ bikes: number }> {
  @InjectLogger()
  private accessor _log!: Logger;

  /** Writes the line of this count. */
  override run(): Promise<{ bikes: number }> {
    this._log.info('stock counted', { bikes: 5 });
    return Promise.resolve({ bikes: 5 });
  }
}
