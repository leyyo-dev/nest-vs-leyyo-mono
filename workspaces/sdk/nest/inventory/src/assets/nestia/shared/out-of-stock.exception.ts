import { ConflictException } from '@nestjs/common';

/** Fewer articles are left than were asked for; the body carries the article and how many. */
export class OutOfStockException extends ConflictException {
  constructor(sku: string, available: number) {
    super({
      statusCode: 409,
      error: 'Conflict',
      message: `Only ${String(available)} of ${sku} left`,
      sku,
      available,
    });
  }
}
