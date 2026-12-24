import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import type { BikeRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from './shop-store.ts';

/** The bikes of the web shop. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly _store: ShopStore) {}

  // Declared before `featured` (A14): Express takes the first route that matches, unless
  // `routeResolutionStrategy: 'specificity'` is set (documented.main.ts).
  /** One bike; 404 when there is none. */
  @Get(':id')
  one(@Param('id') id: string): BikeRecord {
    const bike = this._store.findBike(id);
    if (bike === undefined) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return bike;
  }

  /** The bikes of the front page. */
  @Get('featured')
  featured(): BikeRecord[] {
    return this._store.featured();
  }
}
