import { Controller, Get, Param } from '@nestjs/common';
import { StockService } from '../shop/stock.service.ts';
import type { BikeWithSet } from './bike-with-set.ts';

/** The bikes of the web shop over HTTP; the mistake: the answer points back at itself. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly stock: StockService) {}

  /** One bike with the set it is sold in; the set lists its bikes, so the bike is in its own set. */
  @Get(':id')
  one(@Param('id') id: string): BikeWithSet {
    const { name } = this.stock.bikeOf(id);
    const bike: BikeWithSet = { id, name, set: { name: 'Starter set', bikes: [] } };
    bike.set.bikes.push(bike);
    return bike;
  }
}
