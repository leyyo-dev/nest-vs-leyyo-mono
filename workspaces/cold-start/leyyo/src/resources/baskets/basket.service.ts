import { Injectable, NotFoundError } from '@leyyo/core';
import type { BasketPatchDto } from './basket-patch.dto.ts';
import type { BasketRecord } from './basket.record.ts';
import type { NewBasketDto } from './new-basket.dto.ts';

/** What the shop does with its baskets, kept in memory. */
@Injectable()
export class BasketService {
  private readonly _rows = new Map<string, BasketRecord>([
    ['basket-1', { id: 'basket-1', name: 'First basket', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every basket. */
  list(): BasketRecord[] {
    return [...this._rows.values()];
  }

  /** One basket; a 404 for an id the shop has not. */
  one(id: string): BasketRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'basket', id });
    }
    return row;
  }

  /** Adds a basket under the next id. */
  create(input: NewBasketDto): BasketRecord {
    this._lastId += 1;
    const row: BasketRecord = {
      id: `basket-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a basket. */
  update(input: BasketPatchDto): BasketRecord {
    const before = this.one(input.basketId);
    const row: BasketRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a basket; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'basket', id });
    }
  }
}
