import { fieldGuard, Inject, Input, Output } from '@leyyo/core';
import { Patch } from '@leyyo/common-http';
import { Authenticate } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerStore, type CustomerRow } from '../shop/customer-store.ts';
import { CustomerDto, CustomerPatchDto } from '../field-rule/customer.dto.ts';

/** The customer profiles over HTTP, for a signed-in caller; the write asks the field rules. */
@Controller({ path: '/customers' })
@Authenticate()
export class CustomersController {
  @Inject(CustomerStore)
  private accessor _store!: CustomerStore;

  /** Changes the fields that were sent, once the field rules let the caller write each. */
  @Patch('/:id')
  @Input(CustomerPatchDto)
  @Output(CustomerDto)
  change(input: CustomerPatchDto): CustomerRow {
    const { id, ...fields } = input;
    fieldGuard.authorizeWrite(CustomerPatchDto, this._store.customerOf(id), fields);
    return this._store.change(id, fields);
  }
}
