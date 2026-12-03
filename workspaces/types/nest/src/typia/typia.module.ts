import { Module } from '@nestjs/common';
import { ShopStock } from '../shop-stock.ts';
import { BikesController } from './bikes.controller.ts';
import { CustomersController } from './customers.controller.ts';
import { ListingsController } from './listings.controller.ts';

/** The same routes with typia and nestia: the TypeScript types are compiled into the checks. */
@Module({
  controllers: [BikesController, CustomersController, ListingsController],
  providers: [ShopStock],
})
export class TypiaModule {}
