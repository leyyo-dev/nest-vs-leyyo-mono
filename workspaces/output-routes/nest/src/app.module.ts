import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { BranchesController } from './branches.controller.ts';
import { CustomersController } from './customers.controller.ts';
import { ShopStore } from './shop-store.ts';

/** The web shop's routes for the output and route scenarios, and its store. */
@Module({
  controllers: [BikesController, BranchesController, CustomersController],
  providers: [ShopStore],
})
export class AppModule {}
