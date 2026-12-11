import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Bike } from '../bikes/bike.ts';

/**
 * The bikes, in a repository that nothing injects: the start and the schema task make every
 * declared `@Injectable()` repository, so the entity has one before its controller is checked.
 */
@Injectable()
export class BikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'bikes' });
  }
}
