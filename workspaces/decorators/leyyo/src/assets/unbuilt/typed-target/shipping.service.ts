import { Injectable } from '@leyyo/core';
import { TypedReport } from './typed-report.ts';

/** The parcels of the web shop; the mistake of `on-class`, with the typed decorator. */
@Injectable()
@TypedReport({ kind: 'daily' })
export class ShippingService {
  /** The parcels sent today. */
  @TypedReport({ kind: 'daily' })
  parcelsSent(): number {
    return 9;
  }
}
