import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { BikeDto } from '../bikes/bike.dto.ts';
import type { UpdateBikeDto } from '../bikes/update-bike.dto.ts';
import { Bike } from './bike.entity.ts';

/** The bikes through a TypeORM repository, with no code against a lost update. */
@Injectable()
export class BikesService {
  constructor(
    @InjectRepository(Bike)
    private readonly bikes: Repository<Bike>,
  ) {}

  /** A bike. */
  findOne(id: number): Promise<Bike | null> {
    return this.bikes.findOneBy({ id });
  }

  /** Saves the whole bike as the client has it. */
  replace(id: number, dto: BikeDto): Promise<Bike> {
    return this.bikes.save({ id, model: dto.model, stock: dto.stock, price: dto.price });
  }

  /** Writes the fields the client changed. */
  async update(id: number, dto: UpdateBikeDto): Promise<Bike | null> {
    await this.bikes.update(id, dto);
    return this.bikes.findOneBy({ id });
  }

  /** Sells one bike: reads it, takes one off its stock and saves it. */
  async sell(id: number): Promise<Bike | null> {
    const bike = await this.bikes.findOneBy({ id });
    if (bike === null) {
      return null;
    }
    bike.stock -= 1;
    return this.bikes.save(bike);
  }

  /** Sells one bike in one statement, `stock = stock - 1`. */
  async sellAtomic(id: number): Promise<Bike | null> {
    await this.bikes.decrement({ id }, 'stock', 1);
    return this.bikes.findOneBy({ id });
  }

  /** Deletes a bike. */
  async remove(id: number): Promise<void> {
    await this.bikes.delete(id);
  }
}
