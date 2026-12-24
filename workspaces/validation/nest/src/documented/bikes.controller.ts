import { Controller, Get, ParseBoolPipe, Query } from '@nestjs/common';
import type { BikeRecord } from '@leyyo/nest-vs-leyyo-shared';
import { ShopStore } from '../shop-store.ts';

/**
 * The bikes of the web shop, with the query booleans read the two ways the validation chapter
 * shows (A7): `inStock` by the primitive conversion of the global `ValidationPipe` with
 * `transform: true` (a parameter typed `boolean`), `isElectric` by `ParseBoolPipe`.
 */
@Controller('bikes')
export class DocumentedBikesController {
  constructor(private readonly _store: ShopStore) {}

  /** The bikes that match the filters of the query. */
  @Get()
  list(
    @Query('inStock') inStock?: boolean,
    @Query('isElectric', new ParseBoolPipe({ optional: true })) isElectric?: boolean,
  ): BikeRecord[] {
    return this._store.bikes(inStock, isElectric);
  }
}
