import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { ReviewRecord } from '@leyyo/nest-vs-leyyo-shared';
import { NewReviewDto, ReviewDto } from './review.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The reviews of the bikes. */
@Controller({ path: '/reviews' })
@Public()
export class ReviewsController {
  @Inject(ShopStore)
  private accessor _store!: ShopStore;

  /** Adds a review; the body is assigned over the defaults, as a quick handler does. */
  @Post()
  @Input(NewReviewDto)
  @Output(ReviewDto)
  create(input: NewReviewDto): ReviewRecord {
    return this._store.addReview(Object.assign({ isVerified: false }, input));
  }
}
