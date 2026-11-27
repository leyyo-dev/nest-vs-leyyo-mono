import { Injectable } from '@nestjs/common';
import { customAlphabet } from 'nanoid';

/** Discount coupons, their codes made with nanoid. */
@Injectable()
export class CouponsService {
  private readonly _code = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

  /** A coupon of `percent` off. */
  issue(percent: number): string {
    return `coupon ${this._code()} for ${String(percent)}% off`;
  }
}
