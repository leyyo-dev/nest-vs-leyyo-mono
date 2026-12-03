import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { InvoicesService } from './invoices.service.ts';

/** Mistake 3 with the checks written by hand. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [InvoicesService],
})
export class AppModule {}
