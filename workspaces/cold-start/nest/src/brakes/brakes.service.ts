import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBrakeDto } from './dto/create-brake.dto.ts';
import { UpdateBrakeDto } from './dto/update-brake.dto.ts';
import { Brake } from './entities/brake.entity.ts';

/** What the shop does with its brakes, kept in memory. */
@Injectable()
export class BrakesService {
  private readonly rows = new Map<string, Brake>([
    [
      'brake-1',
      Object.assign(new Brake(), { id: 'brake-1', name: 'First brake', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a brake under the next id. */
  create(createBrakeDto: CreateBrakeDto): Brake {
    this.lastId += 1;
    const row = Object.assign(new Brake(), createBrakeDto, { id: `brake-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every brake. */
  findAll(): Brake[] {
    return [...this.rows.values()];
  }

  /** One brake; a 404 for an id the shop has not. */
  findOne(id: string): Brake {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Brake ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a brake. */
  update(id: string, updateBrakeDto: UpdateBrakeDto): Brake {
    return Object.assign(this.findOne(id), updateBrakeDto);
  }

  /** Removes a brake; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Brake ${id} not found`);
    }
  }
}
