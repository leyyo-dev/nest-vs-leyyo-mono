import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBikeDto } from './dto/create-bike.dto.ts';
import { UpdateBikeDto } from './dto/update-bike.dto.ts';
import { Bike } from './entities/bike.entity.ts';

/** What the shop does with its bikes, kept in memory. */
@Injectable()
export class BikesService {
  private readonly rows = new Map<string, Bike>([
    [
      'bike-1',
      Object.assign(new Bike(), { id: 'bike-1', name: 'First bike', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a bike under the next id. */
  create(createBikeDto: CreateBikeDto): Bike {
    this.lastId += 1;
    const row = Object.assign(new Bike(), createBikeDto, { id: `bike-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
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

  /** Removes a bike; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Bike ${id} not found`);
    }
  }
}
