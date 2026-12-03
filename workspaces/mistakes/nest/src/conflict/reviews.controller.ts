import { Body, Controller, Param, Post } from '@nestjs/common';
import { NewReviewDto, type Review } from './review.dto.ts';

/** The reviews of a bike over HTTP. */
@Controller('bikes')
export class ReviewsController {
  /** Adds a review to a bike; the mistake: the id is said to come from the path and from the body. */
  @Post(':id/reviews')
  add(@Param('id') @Body('id') id: string, @Body() review: NewReviewDto): Review {
    return { bikeId: id, comment: review.comment };
  }
}
