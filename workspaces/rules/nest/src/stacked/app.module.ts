import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** Two mixins on one controller. */
@Module({ controllers: [BikesController], providers: [ShopStore] })
export class AppModule {}
