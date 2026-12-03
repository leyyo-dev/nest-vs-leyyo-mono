import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Bike } from './bike.ts';

/** The bikes of the shops, with the record cache of the entity layer on the connection `main`. */
@Injectable()
export class BikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'bikes', cache: 'main', ids: 'given' });
  }
}
