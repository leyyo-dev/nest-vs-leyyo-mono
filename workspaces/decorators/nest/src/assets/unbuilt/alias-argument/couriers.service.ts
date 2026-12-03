import { Injectable } from '@nestjs/common';
import { AdminOnly } from '../../../decorators/admin-only.decorator.ts';

/** The couriers of the web shop; the mistake: `@AdminOnly` fixed the role, and one is given. */
@Injectable()
export class CouriersService {
  /** Sends every courier home. */
  @AdminOnly(['clerk'])
  recallAll(): number {
    return 2;
  }
}
