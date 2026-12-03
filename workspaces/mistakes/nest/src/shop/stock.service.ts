import { Injectable, NotFoundException } from '@nestjs/common';
import { BIKE_ROWS, type BikeRow } from './bike-data.ts';

/** The stock of the web shop. */
@Injectable()
export class StockService {
  /** One bike; 404 when there is none. */
  bikeOf(id: string): BikeRow {
    const bike = BIKE_ROWS.find((r) => r.id === id);
    if (bike === undefined) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return bike;
  }
}
