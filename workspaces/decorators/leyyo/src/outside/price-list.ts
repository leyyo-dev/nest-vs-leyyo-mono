import { Audited } from '../decorators/audited.ts';

/** The price list; a plain class, no service of the container. */
@Audited()
export class PriceList {
  /** The price of a bike, in cents. */
  priceOf(): number {
    return 79_900;
  }
}
