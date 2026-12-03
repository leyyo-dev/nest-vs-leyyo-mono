import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { BikeChangesDto } from './bike-changes.dto.ts';
import { Bike } from './bike.entity.ts';
import type { NewBikeDto } from './new-bike.dto.ts';

/** The bikes in PostgreSQL through the repository of TypeORM. */
@Injectable()
export class BikesService {
  constructor(
    @InjectRepository(Bike)
    protected readonly bikes: Repository<Bike>,
  ) {}

  /** Stores a bike. */
  create(dto: NewBikeDto): Promise<Bike> {
    return this.bikes.save(this.bikes.create(dto));
  }

  /** One bike; 404 for an unknown id. */
  async get(id: number): Promise<Bike> {
    const bike = await this.bikes.findOneBy({ id });
    if (!bike) {
      throw new NotFoundException();
    }
    return bike;
  }

  /** Changes fields of a bike: `preload` reads it and lays the new values over it, `save` writes it. */
  async change(id: number, dto: BikeChangesDto): Promise<Bike> {
    // eslint-disable-next-line @typescript-eslint/no-misused-spread -- NestJS lays a DTO over an entity with a spread
    const bike = await this.bikes.preload({ id, ...dto });
    if (!bike) {
      throw new NotFoundException();
    }
    return this.bikes.save(bike);
  }

  /** Deletes a bike: loads it and removes it. */
  async remove(id: number): Promise<void> {
    await this.bikes.remove(await this.get(id));
  }

  /** Added later: a new price for every bike of a model, in one statement. */
  async discount(model: string, price: number): Promise<number> {
    return (await this.bikes.update({ model }, { price })).affected ?? 0;
  }

  /** Added later: two bikes swap their prices in a transaction; a missing second bike rolls it back. */
  async swap(firstId: number, secondId: number): Promise<void> {
    await this.bikes.manager.transaction(async (manager) => {
      const bikes = manager.getRepository<Bike>(this.bikes.target);
      const first = await bikes.findOneByOrFail({ id: firstId });
      const second = await bikes.findOneBy({ id: secondId });
      const price = first.price;
      first.price = second?.price ?? 0;
      await bikes.save(first);
      if (!second) {
        throw new NotFoundException();
      }
      second.price = price;
      await bikes.save(second);
    });
  }

  /** Added later: a price written with a statement of the service's own. */
  async rawPrice(id: number): Promise<void> {
    await this.bikes.query(`UPDATE ${this.bikes.metadata.tablePath} SET price = 1 WHERE id = $1`, [
      id,
    ]);
  }

  /** Added later: a price set by id, without loading the bike first. */
  async quickPrice(id: number): Promise<void> {
    await this.bikes.update(id, { price: 2 });
  }

  /** Added later: a bike deleted by id, without loading it first. */
  async quickRemove(id: number): Promise<void> {
    await this.bikes.delete(id);
  }
}
