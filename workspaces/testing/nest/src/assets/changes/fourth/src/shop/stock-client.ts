import { Injectable } from '@nestjs/common';

/** The client of the stock service; the real one would call it over HTTP. */
@Injectable()
export class StockClient {
  /** The bikes the real client reserved, so a test can see that it ran. */
  readonly reserved: string[] = [];

  /** Reserves a bike for an order. */
  reserve(bikeId: string): Promise<void> {
    this.reserved.push(bikeId);
    return Promise.resolve();
  }
}
