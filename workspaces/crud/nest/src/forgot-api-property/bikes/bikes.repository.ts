import { Injectable } from '@nestjs/common';
import { Bike } from './entities/bike.entity.ts';

/** The bikes of the shop, kept in memory. */
@Injectable()
export class BikesRepository {
  private readonly rows = new Map<string, Bike>([
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS writes an entity as an object literal of its class
    ['bike-1', { id: 'bike-1', model: 'Gravel One', price: 189900, color: 'sand' }],
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS writes an entity as an object literal of its class
    ['bike-2', { id: 'bike-2', model: 'City E', price: 249900, color: 'black' }],
  ]);
  private lastId = 2;

  /** Every bike. */
  list(): Bike[] {
    return [...this.rows.values()];
  }

  /** The bike of an id, if the shop has it. */
  find(id: string): Bike | undefined {
    return this.rows.get(id);
  }

  /** Keeps a new bike under the next id. */
  insert(fields: Omit<Bike, 'id'>): Bike {
    this.lastId += 1;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS writes an entity as an object literal of its class
    return this.save({ ...fields, id: `bike-${String(this.lastId)}` });
  }

  /** Keeps a bike under its id. */
  save(row: Bike): Bike {
    this.rows.set(row.id, row);
    return row;
  }

  /** Removes a bike; whether the shop had it. */
  remove(id: string): boolean {
    return this.rows.delete(id);
  }
}
