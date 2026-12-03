import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { CouriersService } from './couriers.service.ts';

/** Mistake 4, the target: `@AdminOnly`, meant for methods only, on a class. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [CouriersService],
})
export class AppModule {}
