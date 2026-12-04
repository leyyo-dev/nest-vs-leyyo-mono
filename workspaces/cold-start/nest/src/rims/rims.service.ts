import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateRimDto } from './dto/create-rim.dto.ts';
import { UpdateRimDto } from './dto/update-rim.dto.ts';
import { Rim } from './entities/rim.entity.ts';

/** What the shop does with its rims, kept in memory. */
@Injectable()
export class RimsService {
  private readonly rows = new Map<string, Rim>([
    ['rim-1', Object.assign(new Rim(), { id: 'rim-1', name: 'First rim', price: 1900, stock: 3 })],
  ]);
  private lastId = 1;

  /** Adds a rim under the next id. */
  create(createRimDto: CreateRimDto): Rim {
    this.lastId += 1;
    const row = Object.assign(new Rim(), createRimDto, { id: `rim-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every rim. */
  findAll(): Rim[] {
    return [...this.rows.values()];
  }

  /** One rim; a 404 for an id the shop has not. */
  findOne(id: string): Rim {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Rim ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a rim. */
  update(id: string, updateRimDto: UpdateRimDto): Rim {
    return Object.assign(this.findOne(id), updateRimDto);
  }

  /** Removes a rim; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Rim ${id} not found`);
    }
  }
}
