import { Body, Controller, Post } from '@nestjs/common';
import type { ReviewRecord } from '@leyyo/nest-vs-leyyo-shared';
import { NewReviewDto } from './review.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The reviews of the bikes. */
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly _store: ShopStore) {}

  /** Adds a review; the body is assigned over the defaults, as a quick handler does. */
  @Post()
  create(@Body() input: NewReviewDto): ReviewRecord {
    return this._store.addReview(Object.assign({ isVerified: false }, input));
  }
}
