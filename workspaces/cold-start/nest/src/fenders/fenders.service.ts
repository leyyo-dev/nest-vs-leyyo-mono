import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateFenderDto } from './dto/create-fender.dto.ts';
import { UpdateFenderDto } from './dto/update-fender.dto.ts';
import { Fender } from './entities/fender.entity.ts';

/** What the shop does with its fenders, kept in memory. */
@Injectable()
export class FendersService {
  private readonly rows = new Map<string, Fender>([
    [
      'fender-1',
      Object.assign(new Fender(), { id: 'fender-1', name: 'First fender', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a fender under the next id. */
  create(createFenderDto: CreateFenderDto): Fender {
    this.lastId += 1;
    const row = Object.assign(new Fender(), createFenderDto, {
      id: `fender-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every fender. */
  findAll(): Fender[] {
    return [...this.rows.values()];
  }

  /** One fender; a 404 for an id the shop has not. */
  findOne(id: string): Fender {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Fender ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a fender. */
  update(id: string, updateFenderDto: UpdateFenderDto): Fender {
    return Object.assign(this.findOne(id), updateFenderDto);
  }

  /** Removes a fender; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Fender ${id} not found`);
    }
  }
}
