import { Injectable } from '@nestjs/common';

/** A stored record: its id and whatever the entity keeps, declared in a DTO or not. */
export type StoredRecord = Readonly<Record<string, unknown>> & { readonly id: string };

/** What the shop holds at its start; every record has one field no DTO declares. */
const SEED: Readonly<Record<string, readonly StoredRecord[]>> = {
  bike: [
    { id: 'bike-1', model: 'corvelli-rondine', priceCents: 249_900, costCents: 140_000 },
    { id: 'bike-2', model: 'skarno-birk', priceCents: 79_900, costCents: 41_000 },
  ],
  customer: [
    {
      id: 'customer-1',
      givenName: 'Jurgen',
      email: 'jurgen.weissenborn@mail.example',
      passwordHash: 'sha256:5f4dcc3b',
    },
  ],
  rental: [
    { id: 'rental-1', bikeId: 'bike-1', customerId: 'customer-1', days: 3, internalNote: 'vip' },
  ],
};

/** The shop in memory: one table of records per entity, the same as the Leyyo application's. */
@Injectable()
export class ShopStore {
  private readonly _tables = new Map<string, Map<string, StoredRecord>>();
  private _count = 100;

  /** Every record of an entity. */
  list(entity: string): StoredRecord[] {
    return [...this._tableOf(entity).values()];
  }

  /** One record, or `undefined`. */
  find(entity: string, id: string): StoredRecord | undefined {
    return this._tableOf(entity).get(id);
  }

  /** Adds a record under the next id of its entity. */
  insert(entity: string, fields: object): StoredRecord {
    this._count += 1;
    const row: StoredRecord = { ...fields, id: `${entity}-${String(this._count)}` };
    this._tableOf(entity).set(row.id, row);
    return row;
  }

  /** Changes the given fields of a record; `undefined` when there is none. */
  update(entity: string, id: string, fields: object): StoredRecord | undefined {
    const table = this._tableOf(entity);
    const before = table.get(id);
    if (before === undefined) {
      return undefined;
    }
    const row: StoredRecord = { ...before, ...fields, id };
    table.set(id, row);
    return row;
  }

  /** Removes a record; whether there was one. */
  remove(entity: string, id: string): boolean {
    return this._tableOf(entity).delete(id);
  }

  private _tableOf(entity: string): Map<string, StoredRecord> {
    let table = this._tables.get(entity);
    if (table === undefined) {
      table = new Map((SEED[entity] ?? []).map((r) => [r.id, r]));
      this._tables.set(entity, table);
    }
    return table;
  }
}
