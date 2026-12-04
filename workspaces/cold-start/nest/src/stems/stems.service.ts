import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateStemDto } from './dto/create-stem.dto.ts';
import { UpdateStemDto } from './dto/update-stem.dto.ts';
import { Stem } from './entities/stem.entity.ts';

/** What the shop does with its stems, kept in memory. */
@Injectable()
export class StemsService {
  private readonly rows = new Map<string, Stem>([
    [
      'stem-1',
      Object.assign(new Stem(), { id: 'stem-1', name: 'First stem', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a stem under the next id. */
  create(createStemDto: CreateStemDto): Stem {
    this.lastId += 1;
    const row = Object.assign(new Stem(), createStemDto, { id: `stem-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every stem. */
  findAll(): Stem[] {
    return [...this.rows.values()];
  }

  /** One stem; a 404 for an id the shop has not. */
  findOne(id: string): Stem {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Stem ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a stem. */
  update(id: string, updateStemDto: UpdateStemDto): Stem {
    return Object.assign(this.findOne(id), updateStemDto);
  }

  /** Removes a stem; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Stem ${id} not found`);
    }
  }
}
