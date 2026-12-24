import { Module } from '@nestjs/common';
import { BikesController } from '../bikes.controller.ts';
import { ShopStore } from '../shop-store.ts';
import { BranchesController } from './branches.controller.ts';
import { CustomersController } from './customers.controller.ts';

/** The same routes, with a schema on each answer that the "Serialization" page would give one. */
@Module({
  controllers: [BikesController, BranchesController, CustomersController],
  providers: [ShopStore],
})
export class AppModule {}
