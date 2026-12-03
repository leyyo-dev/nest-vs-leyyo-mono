import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { BikesService } from './bikes.service.ts';
import { CustomersController } from './customers.controller.ts';
import { CustomersService } from './customers.service.ts';
import { RentalsController } from './rentals.controller.ts';
import { RentalsService } from './rentals.service.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** Three entities on `@nestjsx/crud`. */
@Module({
  controllers: [BikesController, CustomersController, RentalsController],
  providers: [ShopStore, BikesService, CustomersService, RentalsService],
})
export class AppModule {}
