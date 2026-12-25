import { Injectable } from '@leyyo/core';
import { AdminOnly } from '../../../decorators/admin-only.ts';

/** The couriers of the web shop; the mistake: `@AdminOnly` is for methods, `@Roles` takes a class. */
@Injectable()
@AdminOnly()
export class CouriersService {
  /** The couriers on the road. */
  onTheRoad(): number {
    return 2;
  }
}
