import { NotFoundException } from '@nestjs/common';

/** The shop has no bike of the id. */
export class BikeNotFoundException extends NotFoundException {
  constructor(bikeId: string) {
    super(`Bike ${bikeId} is not sold here`);
  }
}
