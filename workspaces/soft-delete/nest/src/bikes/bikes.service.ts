import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Not, Repository } from 'typeorm';
import { Bike } from './bike.entity.ts';
import type { CreateBikeDto } from './create-bike.dto.ts';
import type { UpdateBikeDto } from './update-bike.dto.ts';

/** The bikes in PostgreSQL through TypeORM, deleted with `softDelete` and brought back with `restore`. */
@Injectable()
export class BikesService {
  constructor(
    @InjectRepository(Bike)
    private readonly bikes: Repository<Bike>,
  ) {}

  /** Stores a bike. */
  create(dto: CreateBikeDto): Promise<Bike> {
    return this.bikes.save(this.bikes.create(dto));
  }

  /** The bikes, oldest first. */
  findAll(): Promise<Bike[]> {
    return this.bikes.find({ order: { id: 'ASC' } });
  }

  /** How many bikes there are. */
  count(): Promise<number> {
    return this.bikes.count();
  }

  /** The bikes under a price. */
  cheaperThan(price: number): Promise<Bike[]> {
    return this.bikes.find({ where: { price: LessThan(price) }, order: { id: 'ASC' } });
  }

  /** One bike; 404 when there is none. */
  async findOne(id: number): Promise<Bike> {
    const bike = await this.bikes.findOneBy({ id });
    if (bike === null) {
      throw new NotFoundException(`Bike ${String(id)} not found`);
    }
    return bike;
  }

  /** Changes the given fields of a bike. */
  async update(id: number, dto: UpdateBikeDto): Promise<Bike> {
    await this.bikes.update(id, dto);
    return this.findOne(id);
  }

  /** Deletes a bike: sets its `deletedAt`. */
  async remove(id: number): Promise<void> {
    await this.bikes.softDelete(id);
  }

  /** Brings a deleted bike back: clears its `deletedAt`. */
  async restore(id: number): Promise<void> {
    await this.bikes.restore(id);
  }

  /** The deleted bikes. */
  trash(): Promise<Bike[]> {
    return this.bikes.find({
      withDeleted: true,
      where: { deletedAt: Not(IsNull()) },
      order: { id: 'ASC' },
    });
  }

  /** Deletes a bike for good. */
  async purge(id: number): Promise<void> {
    await this.bikes.delete(id);
  }
}
