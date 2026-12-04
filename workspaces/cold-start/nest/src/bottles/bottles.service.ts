import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBottleDto } from './dto/create-bottle.dto.ts';
import { UpdateBottleDto } from './dto/update-bottle.dto.ts';
import { Bottle } from './entities/bottle.entity.ts';

/** What the shop does with its bottles, kept in memory. */
@Injectable()
export class BottlesService {
  private readonly rows = new Map<string, Bottle>([
    [
      'bottle-1',
      Object.assign(new Bottle(), { id: 'bottle-1', name: 'First bottle', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a bottle under the next id. */
  create(createBottleDto: CreateBottleDto): Bottle {
    this.lastId += 1;
    const row = Object.assign(new Bottle(), createBottleDto, {
      id: `bottle-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every bottle. */
  findAll(): Bottle[] {
    return [...this.rows.values()];
  }

  /** One bottle; a 404 for an id the shop has not. */
  findOne(id: string): Bottle {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Bottle ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a bottle. */
  update(id: string, updateBottleDto: UpdateBottleDto): Bottle {
    return Object.assign(this.findOne(id), updateBottleDto);
  }

  /** Removes a bottle; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Bottle ${id} not found`);
    }
  }
}
