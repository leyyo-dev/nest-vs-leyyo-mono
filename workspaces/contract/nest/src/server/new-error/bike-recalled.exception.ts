import { ConflictException } from '@nestjs/common';

/** The maker called the bike back, so none is sold. A 409, as `OutOfStockException`. */
export class BikeRecalledException extends ConflictException {
  constructor(bikeId: string) {
    super({
      statusCode: 409,
      error: 'Conflict',
      message: `Bike ${bikeId} is recalled by its maker`,
      bikeId,
    });
  }
}
