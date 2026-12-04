import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSaddleDto } from './dto/create-saddle.dto.ts';
import { UpdateSaddleDto } from './dto/update-saddle.dto.ts';
import { Saddle } from './entities/saddle.entity.ts';

/** What the shop does with its saddles, kept in memory. */
@Injectable()
export class SaddlesService {
  private readonly rows = new Map<string, Saddle>([
    [
      'saddle-1',
      Object.assign(new Saddle(), { id: 'saddle-1', name: 'First saddle', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a saddle under the next id. */
  create(createSaddleDto: CreateSaddleDto): Saddle {
    this.lastId += 1;
    const row = Object.assign(new Saddle(), createSaddleDto, {
      id: `saddle-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every saddle. */
  findAll(): Saddle[] {
    return [...this.rows.values()];
  }

  /** One saddle; a 404 for an id the shop has not. */
  findOne(id: string): Saddle {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Saddle ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a saddle. */
  update(id: string, updateSaddleDto: UpdateSaddleDto): Saddle {
    return Object.assign(this.findOne(id), updateSaddleDto);
  }

  /** Removes a saddle; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Saddle ${id} not found`);
    }
  }
}
