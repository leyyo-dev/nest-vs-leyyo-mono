import { TypedBody, TypedRoute } from '@nestia/core';
import { Controller } from '@nestjs/common';
import type { BikeListing, CreateBike } from './shop.ts';

/** The used bikes customers offer; the interface is the rule of the body. */
@Controller('listings')
export class ListingsController {
  private _count = 0;

  /** Adds a listing; the body is spread into the answer, as a quick handler does. */
  @TypedRoute.Post()
  create(@TypedBody() input: CreateBike): BikeListing {
    this._count += 1;
    return { isElectric: false, ...input, id: `listing-${String(this._count)}` };
  }
}
