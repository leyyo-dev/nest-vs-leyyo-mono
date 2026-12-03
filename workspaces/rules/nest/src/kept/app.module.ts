import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.ts';
import { RentalsController } from './rentals.controller.ts';
import { BikesController } from '../bikes/bikes.controller.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** The same shop with one different rule: rentals are never deleted; customers' emails in lowercase. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore],
})
export class AppModule {}
