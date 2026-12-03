import { BaseError, Inject, Injectable, OnReady } from '@leyyo/core';
import { entityContext } from '@leyyo/entity';
import { BikeRepo } from './bike.repo.ts';

/** What a job of the start saw: the bikes it counted, or the error that stopped it. */
export interface JobOutcome {
  readonly job: string;
  readonly models?: readonly string[];
  readonly error?: string;
  readonly message?: string;
}

/**
 * The work of the application outside any request: it fills both shops, then counts the stock
 * twice, once as a job that names no shop and once inside the shop `north`.
 */
@Injectable()
export class StockJob {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** What the jobs saw, in order; `GET /jobs` answers it. */
  readonly outcomes: JobOutcome[] = [];

  /** Seeds the shops and runs the two counts. */
  @OnReady()
  async run(): Promise<void> {
    await entityContext.runIn({ tenant: 'north' }, async () => {
      await this._bikes.insert({ id: 'n-1', model: 'North Gravel', price: 1200 });
      await this._bikes.insert({ id: 'n-2', model: 'North Sprint', price: 900 });
    });
    await entityContext.runIn({ tenant: 'south' }, async () => {
      await this._bikes.insert({ id: 's-1', model: 'South Cruiser', price: 700 });
    });
    await this._count('no-tenant', () => this._models());
    await this._count('in-north', () =>
      entityContext.runIn({ tenant: 'north' }, () => this._models()),
    );
  }

  private async _models(): Promise<string[]> {
    return (await this._bikes.list()).items.map((b) => b.model);
  }

  private async _count(job: string, work: () => Promise<string[]>): Promise<void> {
    try {
      this.outcomes.push({ job, models: await work() });
    } catch (e) {
      const error = BaseError.cast(e);
      this.outcomes.push({ job, error: error.name, message: error.message });
    }
  }
}
