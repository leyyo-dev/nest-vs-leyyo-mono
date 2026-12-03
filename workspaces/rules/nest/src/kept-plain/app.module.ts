import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.ts';
import { BikesController } from '../bikes/bikes.controller.ts';
import { RentalsController } from '../rentals/rentals.controller.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** The same shop with one handler of the mixin overridden as a plain TypeScript override. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore],
})
export class AppModule {}
