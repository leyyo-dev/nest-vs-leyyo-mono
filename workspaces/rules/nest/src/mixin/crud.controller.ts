import {
  Body,
  ClassSerializerInterceptor,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  SerializeOptions,
  UseInterceptors,
  ValidationPipe,
  mixin,
  type Type,
} from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { ShopStore, type StoredRecord } from '../shop/shop-store.ts';

/** What an entity gives the CRUD mixin. */
export interface CrudOptions {
  /** The name of the entity in the store and in its errors. */
  readonly entity: string;
  /** What the routes answer. */
  readonly dto: Type<object>;
  /** The body of `POST`; `PATCH` takes the same fields, each optional. */
  readonly create: Type<object>;
}

/** The handlers the mixin gives a controller. */
export interface CrudApi {
  list(): StoredRecord[];
  one(id: string): StoredRecord;
  create(body: object): StoredRecord;
  update(id: string, body: object): StoredRecord;
  remove(id: string): void;
}

/**
 * The pipe of a body. The global ValidationPipe reads the body's class from `design:paramtypes`,
 * which is `Object` for a class the factory only knows as a value; each body names its class to a
 * pipe of its own.
 */
export const bodyOf = (type: Type<object>): ValidationPipe =>
  new ValidationPipe({ whitelist: true, transform: true, expectedType: type });

/** The five routes of an entity, written once: list, get, create, update, delete. */
export function CrudController(o: CrudOptions): Type<CrudApi> {
  const update = PartialType(o.create);

  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ type: o.dto })
  class CrudHost implements CrudApi {
    constructor(protected readonly store: ShopStore) {}

    /** Every record. */
    @Get()
    list(): StoredRecord[] {
      return this.store.list(o.entity);
    }

    /** One record. */
    @Get(':id')
    one(@Param('id') id: string): StoredRecord {
      return this.found(id, this.store.find(o.entity, id));
    }

    /** A new record. */
    @Post()
    create(@Body(bodyOf(o.create)) body: object): StoredRecord {
      return this.store.insert(o.entity, body);
    }

    /** The given fields of a record. */
    @Patch(':id')
    update(@Param('id') id: string, @Body(bodyOf(update)) body: object): StoredRecord {
      return this.found(id, this.store.update(o.entity, id, body));
    }

    /** Removes a record. */
    @Delete(':id')
    @HttpCode(204)
    remove(@Param('id') id: string): void {
      if (!this.store.remove(o.entity, id)) {
        throw new NotFoundException(`${o.entity} ${id} not found`);
      }
    }

    /** The record, or the error of a missing one. */
    protected found(id: string, row: StoredRecord | undefined): StoredRecord {
      if (row === undefined) {
        throw new NotFoundException(`${o.entity} ${id} not found`);
      }
      return row;
    }
  }
  return mixin(CrudHost);
}
