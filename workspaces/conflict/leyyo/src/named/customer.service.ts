import { Inject, Injectable } from '@leyyo/core';
import { SqlDuplicateError } from '@leyyo/sql';
import type { Customer, NewCustomerDto } from '../customers/customer.dto.ts';
import { CustomerRepo } from '../customers/customer.repo.ts';
import { FieldTakenError } from './field-taken.error.ts';
import { TAKEN_FIELDS } from './taken-fields.ts';

/** The customers, with a taken value as the error of its field, as the README of `@leyyo/sql` tells. */
@Injectable()
export class CustomerService {
  @Inject(CustomerRepo)
  private accessor _customers!: CustomerRepo;

  /** Stores a customer. */
  insert(input: NewCustomerDto): Promise<Customer | undefined> {
    return this._named(this._customers.insert(input));
  }

  /** Changes the email of a customer. */
  setEmail(id: number, email: string): Promise<Customer | undefined> {
    return this._named(this._customers.setEmail(id, email));
  }

  /** Turns the duplicate of a write into the error of the field of its key. */
  private async _named<T>(write: Promise<T>): Promise<T> {
    try {
      return await write;
    } catch (e) {
      const column =
        e instanceof SqlDuplicateError ? e.fields.find((i) => i in TAKEN_FIELDS) : undefined;
      if (column !== undefined) {
        throw new FieldTakenError({ entity: 'customer', field: TAKEN_FIELDS[column] ?? column });
      }
      throw e;
    }
  }
}
