import { Controller, Get, Param } from '@nestjs/common';
import type { Bike } from '../shop/bike-data.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes of the web shop over HTTP; the mistake: `GET /bikes/:id` is declared twice. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly stock: StockService) {}

  /** One bike. */
  @Get(':id')
  one(@Param('id') id: string): Bike {
    const { name, priceCents } = this.stock.bikeOf(id);
    return { id, name, priceCents };
  }

  /** One bike again, written later by someone who did not see the first: the name in capitals. */
  @Get(':id')
  detail(@Param('id') id: string): Bike {
    const { name, priceCents } = this.stock.bikeOf(id);
    return { id, name: name.toUpperCase(), priceCents };
  }
}
