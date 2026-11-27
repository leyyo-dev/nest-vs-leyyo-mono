import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /reviews`: the reviews area (html-entities). */
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the reviews module on the first call (cached after it), then asks its service. */
  @Get()
  async render(): Promise<string> {
    const { ReviewsModule } = await import('./reviews.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => ReviewsModule);
    const { ReviewsService } = await import('../areas/reviews.service.js');
    return moduleRef.get(ReviewsService).render('<b>Great</b> & light');
  }
}
