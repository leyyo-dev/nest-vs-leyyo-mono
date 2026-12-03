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
  mixin,
  type Type,
} from '@nestjs/common';
import { ShopStore, type StoredRecord } from '../shop/shop-store.ts';

/** What an entity gives the CRUD mixin. */
export interface NaiveCrudOptions<C extends object> {
  readonly entity: string;
  readonly dto: Type<object>;
  readonly create: Type<C>;
}

/**
 * The mixin as a controller moved into a factory: the bodies are typed by the type parameters,
 * and the global ValidationPipe is trusted to check them as it checks a controller written by hand.
 */
export function NaiveCrudController<C extends object>(o: NaiveCrudOptions<C>): Type<object> {
  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ type: o.dto })
  class CrudHost {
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
    create(@Body() body: C): StoredRecord {
      return this.store.insert(o.entity, body);
    }

    /** The given fields of a record. */
    @Patch(':id')
    update(@Param('id') id: string, @Body() body: Partial<C>): StoredRecord {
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
