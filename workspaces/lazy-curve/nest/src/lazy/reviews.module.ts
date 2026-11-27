import { Module } from '@nestjs/common';
import { ReviewsService } from '../areas/reviews.service.ts';

/** The reviews area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [ReviewsService] })
export class ReviewsModule {}
