import { Inject, Injectable, OnReady } from '@leyyo/core';
import { BikeRepo } from './bike.repo.ts';

/** The work of the application nobody called: it takes a bike into the stock and reprices it. */
@Injectable()
export class StockJob {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** The bike the job wrote; `GET /later/job-bike` answers it. */
  bikeId: string | undefined;

  /** Writes a bike and changes its price, with no user. */
  @OnReady()
  async run(): Promise<void> {
    const bike = await this._bikes.insert({
      model: 'Stock Count',
      price: 100,
      frameNo: `job-${String(process.pid)}`,
      ownerEmail: 'stock@velo.example',
    });
    await this._bikes.update(bike.id, { price: 90 });
    this.bikeId = bike.id;
  }
}
