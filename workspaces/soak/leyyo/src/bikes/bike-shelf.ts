import { Injectable } from '@leyyo/core';
import type { Bike } from './bike.dto.ts';

/** The bikes the shop always has: ids 1 to 200. */
const SEEDED = 200;
/** The most bikes the shelf keeps of those that were added; the oldest one leaves for a new one. */
const ADDED_MAX = 300;
const CATEGORIES = ['road', 'city', 'gravel', 'e-bike'];

/**
 * The bikes of the shop in memory, bounded: 200 seeded bikes and the last 300 added ones, so the
 * application's own data cannot grow however long it runs.
 */
@Injectable()
export class BikeShelf {
  private readonly _bikes = new Map<number, Bike>();
  private _nextId = SEEDED + 1;

  constructor() {
    for (let id = 1; id <= SEEDED; id += 1) {
      this._bikes.set(id, {
        id,
        name: `Velo ${String(id)}`,
        category: CATEGORIES[id % CATEGORIES.length] ?? 'road',
        priceCents: 50_000 + id * 100,
      });
    }
  }

  /** Every bike on the shelf, the seeded ones first. */
  all(): Bike[] {
    return [...this._bikes.values()];
  }

  /** The bike with the id, if the shelf has it. */
  find(id: number): Bike | undefined {
    return this._bikes.get(id);
  }

  /** Puts a bike on the shelf; past 300 added bikes the oldest added one leaves. */
  add(bike: Omit<Bike, 'id'>): Bike {
    const added = { id: this._nextId, ...bike };
    this._nextId += 1;
    this._bikes.set(added.id, added);
    if (added.id - ADDED_MAX > SEEDED) {
      this._bikes.delete(added.id - ADDED_MAX);
    }
    return added;
  }
}
