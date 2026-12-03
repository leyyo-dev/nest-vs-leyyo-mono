import { Injectable } from '@leyyo/core';
import { Repo } from '@leyyo/entity';
import { Bike } from '../bikes/bike.ts';

/** The bikes, made by the container at its first use: nothing uses it before the start checks. */
@Injectable()
export class BikeRepo extends Repo<Bike> {
  constructor() {
    super(Bike, { collection: 'bikes' });
  }
}
