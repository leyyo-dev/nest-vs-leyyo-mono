import { Injectable, NotFoundException } from '@nestjs/common';
import { BikesRepository } from './bikes.repository.ts';
import { CreateBikeDto } from './dto/create-bike.dto.ts';
import { UpdateBikeDto } from './dto/update-bike.dto.ts';
import { Bike } from './entities/bike.entity.ts';

/** What the shop does with its bikes. */
@Injectable()
export class BikesService {
  constructor(private readonly bikes: BikesRepository) {}

  /** Adds a bike. */
  create(createBikeDto: CreateBikeDto): Bike {
    return this.bikes.insert(createBikeDto);
  }

  /** Every bike. */
  findAll(): Bike[] {
    return this.bikes.list();
  }

  /** One bike; a 404 for an id the shop has not. */
  findOne(id: string): Bike {
    const bike = this.bikes.find(id);
    if (bike === undefined) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return bike;
  }

  /** Changes the given fields of a bike. */
  update(id: string, updateBikeDto: UpdateBikeDto): Bike {
    return this.bikes.save(Object.assign(this.findOne(id), updateBikeDto));
  }

  /** Removes a bike. */
  remove(id: string): void {
    if (!this.bikes.remove(id)) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
  }
}
