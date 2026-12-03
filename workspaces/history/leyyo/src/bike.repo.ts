import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Bike } from './bike.ts';

/** The bikes of the shop, in the table `nvl_history.bikes` of the entity store. */
@Injectable({ eager: true })
export class BikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'bikes' });
  }
}
