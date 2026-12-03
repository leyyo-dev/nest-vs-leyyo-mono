import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';
import { BikeWithSetDto, type BikeWithSet } from './bike-with-set.dto.ts';

/** The bikes of the web shop over HTTP; the mistake: the answer points back at itself. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike with the set it is sold in; the set lists its bikes, so the bike is in its own set. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(BikeWithSetDto)
  one(input: BikeIdDto): BikeWithSet {
    const { id, name } = this._stock.bikeOf(input.id);
    const bike: BikeWithSet = { id, name, set: { name: 'Starter set', bikes: [] } };
    bike.set.bikes.push(bike);
    return bike;
  }
}
