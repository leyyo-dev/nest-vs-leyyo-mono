import { Body, Controller, Post, SerializeOptions } from '@nestjs/common';
import {
  BikeListingSchema,
  CreateBikeSchema,
  type BikeListing,
  type CreateBike,
} from './listing.schema.ts';

/** The used bikes customers offer, with zod schemas through Standard Schema (NestJS 12). */
@Controller('listings')
export class ZodListingsController {
  private _count = 0;

  /**
   * Adds a listing; the body is spread into the answer, as a quick handler does (`isElectric`
   * defaults to `false`: zod types a field left out as `undefined`).
   */
  @Post()
  @SerializeOptions({ schema: BikeListingSchema })
  create(@Body({ schema: CreateBikeSchema }) input: CreateBike): BikeListing {
    this._count += 1;
    return {
      ...input,
      isElectric: input.isElectric ?? false,
      id: `listing-${String(this._count)}`,
    };
  }
}
