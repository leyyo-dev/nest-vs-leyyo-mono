import { Injectable } from '@nestjs/common';
import { Report } from '../decorators/report.decorator.ts';

/** The parcels of the web shop; the mistake: `@Report` above the class, not above the method. */
@Injectable()
@Report({ kind: 'daily' })
export class ShippingService {
  /** The parcels sent today. */
  parcelsSent(): number {
    return 9;
  }
}
