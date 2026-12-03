import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';

/** The shop with its three decorators used as meant. */
@Module({
  imports: [ShopModule, LookupModule],
})
export class AppModule {}
