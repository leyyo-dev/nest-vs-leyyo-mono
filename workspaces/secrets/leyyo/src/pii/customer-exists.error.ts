import { ConflictError, ErrorDef } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import type { CustomerDto } from './customer.dto.ts';

/** The customer exists; the whole record is in its params. */
@ErrorDef(FQN, { message: 'Customer exists' })
export class CustomerExistsError extends ConflictError {
  constructor(customer: CustomerDto) {
    super({ customer });
  }
}
