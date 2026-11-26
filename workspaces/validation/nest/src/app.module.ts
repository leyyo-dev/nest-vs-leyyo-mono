import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { CustomersController } from './customers.controller.ts';
import { OrdersController } from './orders.controller.ts';
import { ReviewsController } from './reviews.controller.ts';
import { ShopStore } from './shop-store.ts';

/** The web shop's routes for the validation scenarios, and its store. */
@Module({
  controllers: [BikesController, CustomersController, OrdersController, ReviewsController],
  providers: [ShopStore],
})
export class AppModule {}
