import { Injectable } from '@nestjs/common';
import { TypedAdminOnly, TypedReport } from './typed-decorators.ts';

/** The parcels of the web shop; the mistakes of `on-class` and `alias-target`, typed. */
@Injectable()
@TypedReport({ kind: 'daily' })
@TypedAdminOnly()
export class ShippingService {
  /** The parcels sent today. */
  @TypedReport({ kind: 'daily' })
  @TypedAdminOnly()
  parcelsSent(): number {
    return 9;
  }
}
