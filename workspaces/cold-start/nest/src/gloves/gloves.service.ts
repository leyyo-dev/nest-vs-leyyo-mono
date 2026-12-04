import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateGloveDto } from './dto/create-glove.dto.ts';
import { UpdateGloveDto } from './dto/update-glove.dto.ts';
import { Glove } from './entities/glove.entity.ts';

/** What the shop does with its gloves, kept in memory. */
@Injectable()
export class GlovesService {
  private readonly rows = new Map<string, Glove>([
    [
      'glove-1',
      Object.assign(new Glove(), { id: 'glove-1', name: 'First glove', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a glove under the next id. */
  create(createGloveDto: CreateGloveDto): Glove {
    this.lastId += 1;
    const row = Object.assign(new Glove(), createGloveDto, { id: `glove-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every glove. */
  findAll(): Glove[] {
    return [...this.rows.values()];
  }

  /** One glove; a 404 for an id the shop has not. */
  findOne(id: string): Glove {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Glove ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a glove. */
  update(id: string, updateGloveDto: UpdateGloveDto): Glove {
    return Object.assign(this.findOne(id), updateGloveDto);
  }

  /** Removes a glove; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Glove ${id} not found`);
    }
  }
}
