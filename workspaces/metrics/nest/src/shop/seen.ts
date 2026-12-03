import { Controller, Get, Injectable } from '@nestjs/common';

/** What the background parts of the shop did so far; `GET /seen` answers it. */
@Injectable()
export class Seen {
  /** The order events the stock handler handled. */
  events = 0;
  /** The bikes those orders took off the shelf. */
  bikesSold = 0;
  /** The receipt jobs the processor ran. */
  jobs = 0;
  /** The runs of the stock count. */
  ticks = 0;
}

/** Shows the suite what the handler, the processor and the cron job did. */
@Controller('seen')
export class SeenController {
  constructor(private readonly seen: Seen) {}

  /** The counts so far. */
  @Get()
  read(): Seen {
    return this.seen;
  }
}
