import { Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler } from '@leyyo/scheduler';
import { Seen } from '../shop/seen.ts';
import { BikeRepo } from './bike.repo.ts';

/** Counts the bikes of the shop every two seconds. */
@Scheduler({ pattern: '*/2 * * * * *', description: 'the stock count of the shop' })
export class StockCountScheduler extends BaseScheduler<{ bikes: number }> {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;
  @Inject(Seen)
  private accessor _seen!: Seen;

  /** One count. */
  override async run(): Promise<{ bikes: number }> {
    const bikes = await this._bikes.count();
    this._seen.ticks += 1;
    return { bikes };
  }
}
