import { CACHE_MANAGER, type Cache } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Seen } from '../shop/seen.ts';
import { Bike } from './bike.entity.ts';

const TTL_MS = 60_000;

/** The bikes in PostgreSQL through TypeORM, read through the Redis cache. */
@Injectable()
export class BikesService {
  constructor(
    @InjectRepository(Bike) private readonly bikes: Repository<Bike>,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly seen: Seen,
  ) {}

  /** A bike from the cache, else from the table (and then cached); `null` when missing. */
  async find(id: number): Promise<Bike | null> {
    const cached = await this.cache.get<Bike>(`bike:${String(id)}`);
    if (cached !== undefined) {
      return cached;
    }
    const bike = await this.bikes.findOneBy({ id });
    if (bike !== null) {
      await this.cache.set(`bike:${String(id)}`, bike, TTL_MS);
    }
    return bike;
  }

  /** Counts the bikes of the shop every two seconds. */
  @Cron('*/2 * * * * *')
  async count(): Promise<void> {
    await this.bikes.count();
    this.seen.ticks += 1;
  }
}
