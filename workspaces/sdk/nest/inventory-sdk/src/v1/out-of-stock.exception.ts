import { ConflictException } from '@nestjs/common';
import type { OutOfStockBody } from './stock.interface.ts';

/** Fewer articles are left than were asked for; the body carries the article and how many. */
export class OutOfStockException extends ConflictException {
  constructor(
    readonly sku: string,
    readonly available: number,
  ) {
    const body: OutOfStockBody = {
      statusCode: 409,
      error: 'Conflict',
      message: `Only ${String(available)} of ${sku} left`,
      sku,
      available,
    };
    super(body);
  }
}
