import { Controller, Get, Param, Post } from '@nestjs/common';
import type { Bike } from '../shop/bike-data.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes of the web shop over HTTP; the mistake: one handler under two HTTP methods. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly stock: StockService) {}

  /** One bike, meant to answer `GET` and `POST`. */
  @Get(':id')
  @Post(':id')
  one(@Param('id') id: string): Bike {
    const { name, priceCents } = this.stock.bikeOf(id);
    return { id, name, priceCents };
  }
}
