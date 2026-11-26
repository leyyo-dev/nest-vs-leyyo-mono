import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import type { BikeRecord } from '@leyyo/nest-vs-leyyo-shared';
import { BikeQuery } from './bike.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The bikes of the web shop. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly _store: ShopStore) {}

  /** The bikes that match the filters of the query. */
  @Get()
  list(@Query() query: BikeQuery): BikeRecord[] {
    return this._store.bikes(query.inStock, query.isElectric);
  }

  /** One bike; 404 when there is none. */
  @Get(':id')
  one(@Param('id') id: string): BikeRecord {
    const bike = this._store.findBike(id);
    if (bike === undefined) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return bike;
  }
}
