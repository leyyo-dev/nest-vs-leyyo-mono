import { Injectable } from '@nestjs/common';

/** The time of the shop, a class of its own so a test can set it. */
@Injectable()
export class Clock {
  /** The current time. */
  now(): Date {
    return new Date();
  }
}
