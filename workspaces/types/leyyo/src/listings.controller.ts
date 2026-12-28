import { Fqn } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { BikeListing, CreateBike } from './listing.ts';
import { FQN } from './leyyo/namespace.ts';

/** The used bikes customers offer; the types of the route are its signature, read by `leyyo extract`. */
@Controller({ path: '/listings' })
@Fqn(FQN.of('ListingsController'))
@Public()
export class ListingsController {
  private _count = 0;

  /** Adds a listing; the seller's email is spread into the answer, as a quick handler does. */
  @Post()
  create(input: CreateBike): BikeListing {
    this._count += 1;
    return { isElectric: false, ...input, id: `listing-${String(this._count)}` };
  }
}
