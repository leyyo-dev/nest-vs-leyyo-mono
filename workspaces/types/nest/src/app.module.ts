import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { CustomersController } from './customers.controller.ts';
import { ListingsController } from './listings.controller.ts';
import { ShopStock } from './shop-stock.ts';

/** The shop's routes for the generic pages and the DTOs of a listing, and its stock. */
@Module({
  controllers: [BikesController, CustomersController, ListingsController],
  providers: [ShopStock],
})
export class AppModule {}
