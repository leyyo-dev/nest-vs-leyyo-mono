import { Injectable, NotFoundException } from '@nestjs/common';
import { Customer } from './customer.ts';

/** The customer profiles of the web shop, in memory. */
@Injectable()
export class CustomerStore {
  private readonly _rows = new Map<string, Customer>([
    [
      'c-1',
      Object.assign(new Customer(), {
        id: 'c-1',
        name: 'Ada Rider',
        email: 'ada@velo.test',
        role: 'customer',
        creditCents: 0,
      }),
    ],
  ]);

  /** One profile; 404 when there is none. */
  customerOf(id: string): Customer {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Customer ${id} not found`);
    }
    return row;
  }

  /** Writes every field that was sent onto the profile, as a quick handler does. */
  change(id: string, fields: object): Customer {
    const row = this.customerOf(id);
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) {
        Object.assign(row, { [key]: value as unknown });
      }
    }
    return row;
  }
}
