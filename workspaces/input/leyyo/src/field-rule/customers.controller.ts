import { Inject, Input, Output } from '@leyyo/core';
import { Patch } from '@leyyo/common-http';
import { Authenticate } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CustomerStore, type CustomerRow } from '../shop/customer-store.ts';
import { CustomerDto, CustomerPatchDto } from './customer.dto.ts';

/**
 * The customer profiles over HTTP, for a signed-in caller: the handler of the naive variant over a
 * DTO whose `role` has a field rule. Nothing here asks the rule; since `@leyyo/security` 2.0.32
 * `@Input` asks it before the handler runs.
 */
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
