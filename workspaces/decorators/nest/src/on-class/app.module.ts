import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { ShippingService } from './shipping.service.ts';

/** Mistake 1: the method decorator `@Report` on a class. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [ShippingService],
})
export class AppModule {}
