import { ConflictException } from '@nestjs/common';

/** Fewer bikes are left than were asked for; the body carries how many. */
export class OutOfStockException extends ConflictException {
  constructor(bikeId: string, requested: number, available: number) {
    super({
      statusCode: 409,
      error: 'Conflict',
      message: `Only ${String(available)} of bike ${bikeId} left, ${String(requested)} asked`,
      bikeId,
      requested,
      available,
    });
  }
}
