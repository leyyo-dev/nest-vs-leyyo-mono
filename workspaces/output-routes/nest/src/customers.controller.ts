import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import type { CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from './shop-store.ts';

/** The customers of the web shop. */
@Controller('customers')
export class CustomersController {
  constructor(private readonly _store: ShopStore) {}

  /** One customer, returned as the store keeps it. */
  @Get(':id')
  one(@Param('id') id: string): CustomerRecord {
    return this._customerOf(id);
  }

  private _customerOf(id: string): CustomerRecord {
    const customer = this._store.findCustomer(id);
    if (customer === undefined) {
      throw new NotFoundException(`Customer ${id} not found`);
    }
    return customer;
  }
}
