import { Module } from '@nestjs/common';
import { LookupModule } from '../lookup/lookup.module.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { InvoicesService } from './invoices.service.ts';

/** Mistake 2: `@Report` and `@Export`, which the team means as either-or, on one method. */
@Module({
  imports: [ShopModule, LookupModule],
  providers: [InvoicesService],
})
export class AppModule {}
