import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { VersionedBikeDto } from '../bikes/versioned-bike.dto.ts';
import { VersionedBike } from './versioned-bike.entity.ts';

/** The bikes with `@VersionColumn` and nothing else: the version of the client goes to TypeORM. */
@Injectable()
export class VersionedBikesService {
  constructor(
    @InjectRepository(VersionedBike)
    private readonly bikes: Repository<VersionedBike>,
  ) {}

  /** A bike. */
  findOne(id: number): Promise<VersionedBike | null> {
    return this.bikes.findOneBy({ id });
  }

  /** Saves the whole bike with the version the client read. */
  save(id: number, dto: VersionedBikeDto): Promise<VersionedBike> {
    return this.bikes.save({
      id,
      model: dto.model,
      stock: dto.stock,
      price: dto.price,
      version: dto.version,
    });
  }

  /** Writes the whole bike with `update()`; the version of the client stays out of the SET. */
  async update(id: number, dto: VersionedBikeDto): Promise<VersionedBike | null> {
    await this.bikes.update(id, { model: dto.model, stock: dto.stock, price: dto.price });
    return this.bikes.findOneBy({ id });
  }

  /**
   * Reads the bike with TypeORM's optimistic lock, which compares the version at the read, then
   * saves the fields of the client.
   */
  async saveAtVersion(id: number, dto: VersionedBikeDto): Promise<VersionedBike> {
    const { version, ...fields } = dto;
    const bike = await this.bikes.findOneOrFail({
      where: { id },
      lock: { mode: 'optimistic', version },
    });
    return this.bikes.save(Object.assign(bike, fields));
  }

  /** Sells one bike: reads it, takes one off its stock and saves it. */
  async sell(id: number): Promise<VersionedBike | null> {
    const bike = await this.bikes.findOneBy({ id });
    if (bike === null) {
      return null;
    }
    bike.stock -= 1;
    return this.bikes.save(bike);
  }
}
