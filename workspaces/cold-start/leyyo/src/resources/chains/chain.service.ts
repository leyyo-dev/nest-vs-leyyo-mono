import { Injectable, NotFoundError } from '@leyyo/core';
import type { ChainPatchDto } from './chain-patch.dto.ts';
import type { ChainRecord } from './chain.record.ts';
import type { NewChainDto } from './new-chain.dto.ts';

/** What the shop does with its chains, kept in memory. */
@Injectable()
export class ChainService {
  private readonly _rows = new Map<string, ChainRecord>([
    ['chain-1', { id: 'chain-1', name: 'First chain', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every chain. */
  list(): ChainRecord[] {
    return [...this._rows.values()];
  }

  /** One chain; a 404 for an id the shop has not. */
  one(id: string): ChainRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'chain', id });
    }
    return row;
  }

  /** Adds a chain under the next id. */
  create(input: NewChainDto): ChainRecord {
    this._lastId += 1;
    const row: ChainRecord = {
      id: `chain-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a chain. */
  update(input: ChainPatchDto): ChainRecord {
    const before = this.one(input.chainId);
    const row: ChainRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a chain; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'chain', id });
    }
  }
}
