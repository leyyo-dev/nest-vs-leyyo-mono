import { Audited } from '../decorators/audited.decorator.ts';

/** The price list; a plain class, in no module. */
@Audited()
export class PriceList {
  /** The price of a bike, in cents. */
  priceOf(): number {
    return 79_900;
  }
}
