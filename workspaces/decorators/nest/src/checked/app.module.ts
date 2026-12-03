import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { InvoicesService } from './invoices.service.ts';

/** The checks written by hand, used as meant. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [InvoicesService],
})
export class AppModule {}
