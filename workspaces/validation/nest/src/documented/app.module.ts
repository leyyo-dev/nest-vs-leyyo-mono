import { Module } from '@nestjs/common';
import { ShopStore } from '../shop-store.ts';
import { DocumentedBikesController } from './bikes.controller.ts';

/** The bikes route of A7 written as the validation chapter converts query booleans. */
@Module({
  controllers: [DocumentedBikesController],
  providers: [ShopStore],
})
export class DocumentedModule {}
