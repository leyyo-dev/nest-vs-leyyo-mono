import {
  arrayType,
  generic,
  intersectionType,
  defineRule,
  Inject,
  Input,
  NoInput,
  NotFoundError,
  Output,
  toNode,
} from '@leyyo/core';
import { Delete, Get, Patch, Post, Throws } from '@leyyo/common-http';
import { IdDto } from './id.dto.ts';
import { FQN } from '../shop/namespace.ts';
import { ShopStore, type StoredRecord } from '../shop/shop-store.ts';

type DtoClass = abstract new () => object;

/** What an entity gives the CRUD rule. */
export interface CrudOptions {
  /** The name of the entity in the store and in its errors. */
  readonly entity: string;
  /** What the routes answer. */
  readonly dto: DtoClass;
  /** The body of `POST`; `PATCH` takes the same fields, each optional. */
  readonly create: DtoClass;
}

/** The five routes of an entity, written once: list, get, create, update, delete. */
export const Crud = defineRule(FQN.of('Crud'), (o: CrudOptions, Base) => {
  class CrudApi extends Base {
    @Inject(ShopStore)
    accessor store!: ShopStore;

    /** Every record. */
    @Get()
    @NoInput()
    @Output(arrayType(toNode(o.dto)))
    list(): StoredRecord[] {
      return this.store.list(o.entity);
    }

    /** One record. */
    @Get('/:id')
    @Input(IdDto)
    @Output(o.dto)
    @Throws(NotFoundError)
    one(input: IdDto): StoredRecord {
      return this.found(input.id, this.store.find(o.entity, input.id));
    }

    /** A new record. */
    @Post()
    @Input(o.create)
    @Output(o.dto)
    create(input: object): StoredRecord {
      return this.store.insert(o.entity, input);
    }

    /** The given fields of a record: the fields of `create`, none required, and the `:id`. */
    @Patch('/:id')
    @Input(intersectionType(generic('Partial', o.create), toNode(IdDto)))
    @Output(o.dto)
    @Throws(NotFoundError)
    update(input: IdDto): StoredRecord {
      return this.found(input.id, this.store.update(o.entity, input.id, input));
    }

    /** Removes a record. */
    @Delete('/:id')
    @Input(IdDto)
    @Output('undefined')
    @Throws(NotFoundError)
    remove(input: IdDto): void {
      if (!this.store.remove(o.entity, input.id)) {
        throw new NotFoundError({ entity: o.entity, id: input.id });
      }
    }

    /** The record, or the error of a missing one. */
    protected found(id: string, row: StoredRecord | undefined): StoredRecord {
      if (row === undefined) {
        throw new NotFoundError({ entity: o.entity, id });
      }
      return row;
    }
  }
  return CrudApi;
});
