import { Inject, Input, Output } from '@leyyo/core';
import { Patch } from '@leyyo/common-http';
import { Authenticate } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerStore, type CustomerRow } from '../shop/customer-store.ts';
import { CustomerDto, CustomerPatchDto } from './customer.dto.ts';

/** The customer profiles over HTTP, for a signed-in caller. */
@Controller({ path: '/customers' })
@Authenticate()
export class CustomersController {
  @Inject(CustomerStore)
  private accessor _store!: CustomerStore;

  /** Changes the fields that were sent. */
  @Patch('/:id')
  @Input(CustomerPatchDto)
  @Output(CustomerDto)
  change(input: CustomerPatchDto): CustomerRow {
    const { id, ...fields } = input;
    return this._store.change(id, fields);
  }
}
