import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Rental } from './rental.ts';

/** The rentals in the entity store `main`. */
@Injectable({ eager: true })
export class RentalRepo extends Repo<Rental> {
  constructor() {
    super(Rental, { collection: 'rentals' });
  }
}
