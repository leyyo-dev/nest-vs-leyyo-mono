import { Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Bike } from '../bikes/bike.entity.ts';
import { Rental } from '../rentals/rental.entity.ts';
import { LaterService } from './later.service.ts';

/** The routes added later. */
@Controller('later')
export class LaterController {
  constructor(private readonly later: LaterService) {}

  /** The bikes under 1000. */
  @Get('cheap')
  cheap(): Promise<Bike[]> {
    return this.later.cheap();
  }

  /** The price of the bike with the SKU. */
  @Get('prices/:sku')
  price(@Param('sku') sku: string): Promise<number | undefined> {
    return this.later.price(sku);
  }

  /** The SKUs of the stock report. */
  @Get('skus')
  skus(): Promise<string[]> {
    return this.later.skus();
  }

  /** The rentals with their bikes. */
  @Get('rentals')
  joined(): Promise<Rental[]> {
    return this.later.joined();
  }

  /** The value of the stock. */
  @Get('stock-value')
  stockValue(): Promise<number> {
    return this.later.stockValue();
  }

  /** A new price for every bike of a model. */
  @Post('reprice')
  reprice(
    @Query('model') model: string,
    @Query('price', ParseIntPipe) price: number,
  ): Promise<number> {
    return this.later.reprice(model, price);
  }
}
