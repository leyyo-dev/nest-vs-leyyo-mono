import { NotFoundException, NotImplementedException } from '@nestjs/common';
import { CrudService, type CrudRequest } from '@nestjsx/crud';
import type { ShopStore, StoredRecord } from '../shop/shop-store.ts';

/**
 * The package's service contract over the in-memory store: what `@nestjsx/crud-typeorm` is for a
 * database. The package gives the routes; a store that is not TypeORM gives this class.
 */
export abstract class MemoryCrudService extends CrudService<StoredRecord> {
  protected constructor(
    private readonly _store: ShopStore,
    private readonly _entity: string,
  ) {
    super();
  }

  /** Every record. */
  override getMany(): Promise<StoredRecord[]> {
    return Promise.resolve(this._store.list(this._entity));
  }

  /** One record. */
  override getOne(req: CrudRequest): Promise<StoredRecord> {
    const id = this._idOf(req);
    return Promise.resolve(this._found(id, this._store.find(this._entity, id)));
  }

  /** A new record. */
  override createOne(_req: CrudRequest, dto: StoredRecord): Promise<StoredRecord> {
    return Promise.resolve(this._store.insert(this._entity, dto));
  }

  /** The given fields of a record. */
  override updateOne(req: CrudRequest, dto: StoredRecord): Promise<StoredRecord> {
    const id = this._idOf(req);
    return Promise.resolve(this._found(id, this._store.update(this._entity, id, dto)));
  }

  /** Removes a record. */
  override deleteOne(req: CrudRequest): Promise<void> {
    const id = this._idOf(req);
    if (!this._store.remove(this._entity, id)) {
      throw new NotFoundException(`${this._entity} ${id} not found`);
    }
    return Promise.resolve();
  }

  /** Not a route of the shop. */
  override createMany(): Promise<StoredRecord[]> {
    throw new NotImplementedException();
  }

  /** Not a route of the shop. */
  override replaceOne(): Promise<StoredRecord> {
    throw new NotImplementedException();
  }

  /** Not a route of the shop. */
  override recoverOne(): Promise<StoredRecord> {
    throw new NotImplementedException();
  }

  private _idOf(req: CrudRequest): string {
    return String(req.parsed.paramsFilter.find((f) => f.field === 'id')?.value);
  }

  private _found(id: string, row: StoredRecord | undefined): StoredRecord {
    if (row === undefined) {
      throw new NotFoundException(`${this._entity} ${id} not found`);
    }
    return row;
  }
}
