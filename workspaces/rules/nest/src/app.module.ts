import { Module } from '@nestjs/common';
import { BikesController } from './bikes/bikes.controller.ts';
import { CustomersController } from './customers/customers.controller.ts';
import { RentalsController } from './rentals/rentals.controller.ts';
import { ShopStore } from './shop/shop-store.ts';

/** Three entities on one CRUD mixin. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore],
})
export class AppModule {}
