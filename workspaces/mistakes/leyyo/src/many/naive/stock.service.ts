import { NotFoundError } from '@leyyo/core';
import { BIKE_ROWS, type BikeRow } from '../../shop/bike-data.ts';

/** The stock of the web shop; the mistake: `@Injectable()` was forgotten. */
export class StockService {
  /** One bike; `NotFoundError` when there is none. */
  bikeOf(id: string): BikeRow {
    const bike = BIKE_ROWS.find((r) => r.id === id);
    if (bike === undefined) {
      throw new NotFoundError({ entity: 'bike', id });
    }
    return bike;
  }
}
