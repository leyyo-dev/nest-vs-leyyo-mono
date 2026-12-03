import { Injectable, NotFoundError } from '@leyyo/core';

/** A customer profile as the shop keeps it; `creditCents` is the store credit Velo gave. */
export interface CustomerRow {
  readonly id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  creditCents: number;
}

/** The customer profiles of the web shop, in memory. */
@Injectable()
export class CustomerStore {
  private readonly _rows = new Map<string, CustomerRow>([
    [
      'c-1',
      { id: 'c-1', name: 'Ada Rider', email: 'ada@velo.test', role: 'customer', creditCents: 0 },
    ],
  ]);

  /** One profile; `NotFoundError` when there is none. */
  customerOf(id: string): CustomerRow {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'customer', id });
    }
    return row;
  }

  /** Writes every field that was sent onto the profile, as a quick handler does. */
  change(id: string, fields: Readonly<Record<string, unknown>>): CustomerRow {
    const row = this.customerOf(id);
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) {
        Object.assign(row, { [key]: value });
      }
    }
    return row;
  }
}
