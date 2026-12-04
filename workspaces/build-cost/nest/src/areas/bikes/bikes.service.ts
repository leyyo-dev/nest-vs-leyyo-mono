import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBikeDto } from './dto/create-bike.dto.js';
import { UpdateBikeDto } from './dto/update-bike.dto.js';
import { Bike } from './entities/bike.entity.js';

/** What the shop does with its bikes, kept in memory. */
@Injectable()
export class BikesService {
  private readonly rows = new Map<string, Bike>();
  private lastId = 0;

  constructor() {
    this.insert('Bike One', 1000);
  }

  /** Adds a bike under the next id. */
  create(createBikeDto: CreateBikeDto): Bike {
    return this.insert(createBikeDto.name, createBikeDto.price);
  }

  /** Every bike. */
  findAll(): Bike[] {
    return [...this.rows.values()];
  }

  /** One bike; a 404 for an id the shop has not. */
  findOne(id: string): Bike {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a bike. */
  update(id: string, updateBikeDto: UpdateBikeDto): Bike {
    return Object.assign(this.findOne(id), updateBikeDto);
  }

  /** Removes a bike. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
  }

  private insert(name: string, price: number): Bike {
    this.lastId += 1;
    const row = new Bike();
    row.id = `bike-${String(this.lastId)}`;
    row.name = name;
    row.price = price;
    this.rows.set(row.id, row);
    return row;
  }
}
