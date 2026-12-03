import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller.ts';

/** The shop; the mistake is in the controller. */
@Module({
  controllers: [ReviewsController],
  providers: [],
})
export class AppModule {}
