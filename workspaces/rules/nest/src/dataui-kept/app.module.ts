import { Module } from '@nestjs/common';
import { RentalsController } from './rentals.controller.ts';
import { BikesController } from '../dataui/bikes.controller.ts';
import { BikesService } from '../dataui/bikes.service.ts';
import { CustomersController } from '../dataui/customers.controller.ts';
import { CustomersService } from '../dataui/customers.service.ts';
import { RentalsService } from '../dataui/rentals.service.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** Three entities on `@dataui/crud`, rentals without their delete route. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore, BikesService, CustomersService, RentalsService],
})
export class AppModule {}
