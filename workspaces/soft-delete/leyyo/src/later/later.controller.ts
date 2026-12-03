import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { Delete, Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeRepo } from '../bikes/bike.repo.ts';
import { BikeIdDto } from './bike-id.dto.ts';
import { BikeTables } from './bike-tables.ts';

/** The routes added later, each written without thinking of the trash. */
@Controller({ path: '/later' })
@Public()
export class LaterController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;
  @Inject(BikeTables)
  private accessor _tables!: BikeTables;

  /** A new list through the repository: the bikes under 1000. */
  @Get('/cheap')
  @NoInput()
  @Output('unknown')
  async cheap(): Promise<unknown> {
    return (await this._bikes.list({ where: [{ name: 'price', op: 'lt', values: [1000] }] })).items;
  }

  /** A new read by a unique value: the price of the bike with the SKU. */
  @Get('/prices/:id')
  @Input(BikeIdDto)
  @Output('number | undefined')
  async price(input: BikeIdDto): Promise<number | undefined> {
    return (await this._bikes.findBy('sku', input.id))?.price;
  }

  /** A report in SQL written by hand. */
  @Get('/skus')
  @NoInput()
  @Output('string[]')
  skus(): Promise<string[]> {
    return this._tables.skus();
  }

  /** The trash, in SQL written by hand. */
  @Get('/trash')
  @NoInput()
  @Output('unknown')
  trash(): Promise<unknown> {
    return this._tables.trash();
  }

  /** Deletes a bike for good, in the trash or not. */
  @Delete('/bikes/:id')
  @Input(BikeIdDto)
  @Output('undefined')
  async purge(input: BikeIdDto): Promise<undefined> {
    await this._bikes.remove(input.id);
    return undefined;
  }
}
