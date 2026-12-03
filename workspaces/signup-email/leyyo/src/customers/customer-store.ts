import { Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import type { NewCustomerInput } from './customer.dto.ts';

/** The customers of the shop: the rows of `signup_email_customers`. */
@Injectable()
export class CustomerStore {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Writes a new customer. */
  async add(id: string, customer: NewCustomerInput): Promise<void> {
    await this._db.execute(
      'INSERT INTO signup_email_customers (id, email, name, language) VALUES ($1, $2, $3, $4)',
      [id, customer.email, customer.name, customer.language],
    );
  }
}
