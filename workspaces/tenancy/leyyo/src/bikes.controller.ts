import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto, NewBikeDto } from './bike.dto.ts';
import { BikeRepo } from './bike.repo.ts';
import { PriceListService } from './price-list.service.ts';
import { StockJob, type JobOutcome } from './stock.job.ts';

/** The bikes of the caller's shop. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** The bikes of the shop. */
  @Get()
  @NoInput()
  @Output('unknown')
  async list(): Promise<unknown> {
    return (await this._bikes.list()).items;
  }

  /** One bike of the shop; 404 for an id the shop has not. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output('unknown')
  one(input: BikeIdDto): Promise<unknown> {
    return this._bikes.get(input.id);
  }

  /** A new bike of the shop. */
  @Post()
  @Input(NewBikeDto)
  @Output('unknown')
  add(input: NewBikeDto): Promise<unknown> {
    return this._bikes.insert({ id: input.id, model: input.model, price: input.price });
  }
}

/** The methods added later, each written without thinking of the shop. */
@Controller({ path: '/later' })
@Public()
export class LaterController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;
  @Inject(PriceListService)
  private accessor _prices!: PriceListService;
  @Inject(StockJob)
  private accessor _job!: StockJob;

  /** A new list: the bikes under 1000. */
  @Get('/sale')
  @NoInput()
  @Output('unknown')
  async sale(): Promise<unknown> {
    return (await this._bikes.list({ where: [{ name: 'price', op: 'lt', values: [1000] }] })).items;
  }

  /** A new read by id: the price label of a bike. */
  @Get('/labels/:id')
  @Input(BikeIdDto)
  @Output('string | undefined')
  async label(input: BikeIdDto): Promise<string | undefined> {
    const bike = await this._bikes.find(input.id);
    return bike === undefined ? undefined : `${bike.model}: ${String(bike.price)}`;
  }

  /** A new write: an import that hands the body to the repository as it came. */
  @Post('/imports')
  @Input('object')
  @Output('unknown')
  import(input: Record<string, unknown>): Promise<unknown> {
    return this._bikes.insert(input);
  }

  /** The cached price list, keyed with the tenant. */
  @Get('/prices')
  @NoInput()
  @Output('string[]')
  prices(): Promise<string[]> {
    return this._prices.prices();
  }

  /** The cached price list added later, keyed without the tenant. */
  @Get('/quick-prices')
  @NoInput()
  @Output('string[]')
  quick(): Promise<string[]> {
    return this._prices.quick();
  }

  /** How often the price lists were loaded, and what the jobs of the start saw. */
  @Get('/report')
  @NoInput()
  @Output('unknown')
  report(): { loads: { prices: number; quick: number }; jobs: readonly JobOutcome[] } {
    return { loads: this._prices.loads, jobs: this._job.outcomes };
  }
}
