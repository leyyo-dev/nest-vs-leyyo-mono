import { Inject, Input, RawOutput } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';

/** A bike with the set it is sold in, as plain data. */
interface BikeWithSet {
  id: string;
  name: string;
  set: { name: string; bikes: BikeWithSet[] };
}

/** The bikes of the web shop over HTTP; the mistake: the answer points back at itself. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike with its set, sent as it is (`@RawOutput`): no type the answer is cast to. */
  @Get('/:id')
  @Input(BikeIdDto)
  @RawOutput()
  one(input: BikeIdDto): BikeWithSet {
    const { id, name } = this._stock.bikeOf(input.id);
    const bike: BikeWithSet = { id, name, set: { name: 'Starter set', bikes: [] } };
    bike.set.bikes.push(bike);
    return bike;
  }
}
