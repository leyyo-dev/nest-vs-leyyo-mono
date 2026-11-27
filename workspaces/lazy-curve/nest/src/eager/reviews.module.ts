import { Controller, Get, Module } from '@nestjs/common';
import { ReviewsService } from '../areas/reviews.service.ts';

/** `GET /reviews`: the reviews area (html-entities). */
@Controller('reviews')
class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** Asks the service of the area. */
  @Get()
  render(): string {
    return this.reviews.render('<b>Great</b> & light');
  }
}

/** The reviews area, imported by the application module. */
@Module({ controllers: [ReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
