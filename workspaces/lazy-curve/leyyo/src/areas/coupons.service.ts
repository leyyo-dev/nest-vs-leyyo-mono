import { Fqn, Injectable } from '@leyyo/core';
import { customAlphabet } from 'nanoid';
import { FQN } from '../leyyo/namespace.ts';

/** Discount coupons, their codes made with nanoid. */
@Fqn(FQN)
@Injectable()
export class CouponsService {
  private readonly _code = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

  /** A coupon of `percent` off. */
  issue(percent: number): string {
    return `coupon ${this._code()} for ${String(percent)}% off`;
  }
}
