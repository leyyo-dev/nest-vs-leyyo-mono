import { Inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import { CustomerDto, CustomerIdDto } from './customer.dto.ts';
import { ShopStore } from './shop-store.ts';

/** The customers of the web shop. */
@Controller({ path: '/customers' })
@Public()
export class CustomersController {
  @Inject(ShopStore)
  private accessor _store!: ShopStore;

  /** One customer, returned as the store keeps it; `@Output` decides what leaves. */
  @Get('/:id')
  @Input(CustomerIdDto)
  @Output(CustomerDto)
  one(input: CustomerIdDto): CustomerRecord {
    return this._customerOf(input.id);
  }

  private _customerOf(id: string): CustomerRecord {
    const customer = this._store.findCustomer(id);
    if (customer === undefined) {
      throw new NotFoundError({ entity: 'customer', id });
    }
    return customer;
  }
}
