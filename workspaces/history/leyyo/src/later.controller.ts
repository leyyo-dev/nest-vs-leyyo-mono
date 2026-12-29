import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { Delete, Get, Post } from '@leyyo/common-http';
import { repositories } from '@leyyo/entity';
import { Controller } from '@leyyo/server';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import { BikeIdDto, DiscountDto, SwapDto } from './bike.dto.ts';
import { BikeRepo } from './bike.repo.ts';
import { StockJob } from './stock.job.ts';

/** The methods added later, each written without thinking of the history. */
@Controller({ path: '/later' })
export class LaterController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;
  @Inject(StockJob)
  private accessor _job!: StockJob;
  @InjectSql()
  private accessor _db!: SqlBase;

  /** A new price for every bike of a model, one `update` after the other. */
  @Post('/discounts')
  @Input(DiscountDto)
  @Output('number')
  async discount(input: DiscountDto): Promise<number> {
    const { items } = await this._bikes.list({
      where: [{ name: 'model', op: 'eq', values: [input.model] }],
    });
    for (const bike of items) {
      await this._bikes.update(bike.id, { price: input.price });
    }
    return items.length;
  }

  /**
   * Two bikes swap their prices in a transaction: both writes stay with their events, or neither.
   * A missing second bike fails the second write and rolls the first back.
   */
  @Post('/swaps')
  @Input(SwapDto)
  @Output('undefined')
  async swap(input: SwapDto): Promise<void> {
    await repositories.transaction(async () => {
      const first = await this._bikes.get(input.first);
      const second = await this._bikes.find(input.second);
      await this._bikes.update(input.first, { price: second?.price ?? 0 });
      await this._bikes.update(input.second, { price: first.price });
    });
  }

  /** A price written with a statement of the service's own, past the repository. */
  @Post('/raw-prices/:id')
  @Input(BikeIdDto)
  @Output('number')
  async rawPrice(input: BikeIdDto): Promise<number> {
    const { affected } = await this._db.execute(
      `UPDATE nvl_history.bikes SET value = jsonb_set(value, '{price}', '1'::jsonb) WHERE key = $1`,
      [input.id],
    );
    return affected;
  }

  /** A price set by id; the repository has one way to write, the one of `PATCH /bikes/:id`. */
  @Post('/quick-prices/:id')
  @Input(BikeIdDto)
  @Output('undefined')
  async quickPrice(input: BikeIdDto): Promise<void> {
    await this._bikes.update(input.id, { price: 2 });
  }

  /** A bike deleted for good, past the trash. */
  @Delete('/quick/:id')
  @Input(BikeIdDto)
  @Output('undefined')
  quickRemove(input: BikeIdDto): Promise<void> {
    return this._bikes.remove(input.id);
  }

  /** The bike the job of the start wrote. */
  @Get('/job-bike')
  @NoInput()
  @Output('string | undefined')
  jobBike(): string | undefined {
    return this._job.bikeId;
  }
}
