import { Inject, Injectable, NotFoundError } from '@leyyo/core';
import type { BikePatchDto } from '../contract/bike-patch.dto.ts';
import type { NewBikeDto } from '../contract/new-bike.dto.ts';
import type { BikeRecord } from './bike.record.ts';
import { BikeRepository } from './bike.repository.ts';

/** What the shop does with its bikes. */
@Injectable()
export class BikeService {
  @Inject(BikeRepository)
  private accessor _bikes!: BikeRepository;

  /** Every bike. */
  list(): BikeRecord[] {
    return this._bikes.list();
  }

  /** One bike; a 404 for an id the shop has not. */
  one(id: string): BikeRecord {
    const bike = this._bikes.find(id);
    if (bike === undefined) {
      throw new NotFoundError({ entity: 'bike', id });
    }
    return bike;
  }

  /** Adds a bike. */
  create(input: NewBikeDto): BikeRecord {
    return this._bikes.insert(input);
  }

  /** Changes the given fields of a bike. */
  update(input: BikePatchDto): BikeRecord {
    const { bikeId, ...changes } = input;
    return this._bikes.save({ ...this.one(bikeId), ...changes });
  }

  /** Removes a bike. */
  remove(id: string): void {
    if (!this._bikes.remove(id)) {
      throw new NotFoundError({ entity: 'bike', id });
    }
  }
}
