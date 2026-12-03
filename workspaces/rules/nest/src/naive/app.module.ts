import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { CustomersController } from './customers.controller.ts';
import { RentalsController } from './rentals.controller.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** Three entities on the naive mixin. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore],
})
export class AppModule {}
