import { Module } from '@nestjs/common';
import { LookupModule } from '../../../lookup/lookup.module.ts';
import { ShopModule } from '../../../shop/shop.module.ts';
import { CouriersService } from './couriers.service.ts';

/** Mistake 4, the argument: `@AdminOnly(['clerk'])`, a role the decorator fixed to `admin`. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [CouriersService],
})
export class AppModule {}
