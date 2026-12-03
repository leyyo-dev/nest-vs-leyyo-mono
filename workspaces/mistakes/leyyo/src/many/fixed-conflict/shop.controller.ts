import { config, Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeIdDto } from '../../shop/bike.dto.ts';
import { PricedBikeDto, type PricedBike } from '../priced-bike.dto.ts';
import { ShopConfig } from '../shop.config.ts';
import { NewReviewDto, ReviewDto, type Review } from './review.dto.ts';
import { StockService } from '../naive/stock.service.ts';

/** The bikes and their reviews over HTTP; the conflict is fixed, the service still is not registered. */
@Controller({ path: '/bikes' })
@Public()
export class ShopController {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** One bike with the currency of the shop. */
  @Get('/:id')
  @Input(BikeIdDto)
  @Output(PricedBikeDto)
  one(input: BikeIdDto): PricedBike {
    const { id, name, priceCents } = this._stock.bikeOf(input.id);
    return { id, name, priceCents, currency: config.get(ShopConfig).currency };
  }

  /** Adds a review to a bike. */
  @Post('/:id/reviews')
  @Input(NewReviewDto)
  @Output(ReviewDto)
  add(input: NewReviewDto): Review {
    return { bikeId: input.id, comment: input.comment };
  }
}
