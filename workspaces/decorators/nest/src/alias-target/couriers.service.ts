import { Injectable } from '@nestjs/common';
import { AdminOnly } from '../decorators/admin-only.decorator.ts';

/** The couriers of the web shop; the mistake: `@AdminOnly` is meant for methods. */
@Injectable()
@AdminOnly()
export class CouriersService {
  /** The couriers on the road. */
  onTheRoad(): number {
    return 2;
  }
}
