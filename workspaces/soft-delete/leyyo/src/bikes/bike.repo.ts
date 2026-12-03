import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Bike } from './bike.ts';

/** The bikes in the entity store `main`. */
@Injectable({ eager: true })
export class BikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'bikes' });
  }
}
