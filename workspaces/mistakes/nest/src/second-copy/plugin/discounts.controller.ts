import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { BIKE_ROWS } from '../../shop/bike-data.ts';

/**
 * The discounts of the web shop, as a plugin that brings its own copy of `@nestjs/common`: the
 * build puts one into `dist/second-copy/plugin/node_modules`, so the files of this folder load
 * that copy.
 */
@Controller('discounts')
export class DiscountsController {
  /** The discount of a bike; 404 when there is no such bike. */
  @Get(':id')
  one(@Param('id') id: string): { bikeId: string; percent: number } {
    if (!BIKE_ROWS.some((r) => r.id === id)) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return { bikeId: id, percent: id === 'city-e' ? 10 : 0 };
  }
}
