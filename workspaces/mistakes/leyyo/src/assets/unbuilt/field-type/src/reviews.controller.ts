import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { NewReviewDto, ReviewDto, type Review } from './review.dto.ts';

/** The reviews of a bike over HTTP. */
@Controller({ path: '/bikes' })
@Public()
export class ReviewsController {
  /** Adds a review to a bike. */
  @Post('/:id/reviews')
  @Input(NewReviewDto)
  @Output(ReviewDto)
  add(input: NewReviewDto): Review {
    return { bikeId: input.id, comment: input.comment };
  }
}
