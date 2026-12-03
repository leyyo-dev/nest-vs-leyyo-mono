import { Injectable } from '@leyyo/core';

/** What the background parts of the shop did so far; `GET /seen` answers it. */
@Injectable()
export class Seen {
  /** The order events the stock listener handled. */
  events = 0;
  /** The bikes those orders took off the shelf. */
  bikesSold = 0;
  /** The receipt jobs the worker ran. */
  jobs = 0;
  /** The runs of the stock count. */
  ticks = 0;
}
