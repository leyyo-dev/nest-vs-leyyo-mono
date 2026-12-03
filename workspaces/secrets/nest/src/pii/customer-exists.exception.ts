import { ConflictException } from '@nestjs/common';
import type { CustomerDto } from './customer.dto.ts';

/** The customer exists; the whole record is in its body. */
export class CustomerExistsException extends ConflictException {
  constructor(customer: CustomerDto) {
    super({ message: 'Customer exists', customer });
  }
}
