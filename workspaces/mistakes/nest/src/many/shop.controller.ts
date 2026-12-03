import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NewReviewDto, type Review } from '../conflict/review.dto.ts';
import type { Bike } from '../shop/bike-data.ts';
import { StockService } from '../shop/stock.service.ts';

/** The bikes and their reviews over HTTP; one of the five mistakes is in `add`. */
@Controller('bikes')
export class ShopController {
  constructor(
    private readonly stock: StockService,
    private readonly config: ConfigService,
  ) {}

  /** One bike with the currency of the shop. */
  @Get(':id')
  one(@Param('id') id: string): Bike & { currency: string | undefined } {
    const { name, priceCents } = this.stock.bikeOf(id);
    return { id, name, priceCents, currency: this.config.get<string>('SHOP_CURRENCY') };
  }

  /** Adds a review to a bike; the mistake: the id is said to come from the path and from the body. */
  @Post(':id/reviews')
  add(@Param('id') @Body('id') id: string, @Body() review: NewReviewDto): Review {
    return { bikeId: id, comment: review.comment };
  }
}
