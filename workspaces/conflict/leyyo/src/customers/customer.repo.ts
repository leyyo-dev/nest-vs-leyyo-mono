import { Injectable } from '@leyyo/core';
import { InjectSql, type SqlBase } from '@leyyo/sql';
import type { Customer, NewCustomerDto } from './customer.dto.ts';

const COLUMNS = 'id, email, phone, shop, card_no AS "cardNo"';

/** The customers in PostgreSQL; the unique constraints of the table guard, nothing is checked first. */
@Injectable()
export class CustomerRepo {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Stores a customer. */
  async insert(input: NewCustomerDto): Promise<Customer | undefined> {
    const { rows } = await this._db.execute<Customer>(
      `INSERT INTO nvl_conflict.customers (email, phone, shop, card_no)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [input.email, input.phone, input.shop, input.cardNo],
    );
    return rows[0];
  }

  /** Changes the email of a customer. */
  async setEmail(id: number, email: string): Promise<Customer | undefined> {
    const { rows } = await this._db.execute<Customer>(
      `UPDATE nvl_conflict.customers SET email = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, email],
    );
    return rows[0];
  }
}
