import { ErrorDef, GoneError } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The coupon is no longer taken (410); its texts ask for `expiredOn`, which nobody gives. */
@ErrorDef(FQN, { message: 'Coupon {{code}} expired on {{expiredOn}}' })
export class CouponExpiredError extends GoneError {}
