import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTireDto } from './dto/create-tire.dto.ts';
import { UpdateTireDto } from './dto/update-tire.dto.ts';
import { Tire } from './entities/tire.entity.ts';

/** What the shop does with its tires, kept in memory. */
@Injectable()
export class TiresService {
  private readonly rows = new Map<string, Tire>([
    [
      'tire-1',
      Object.assign(new Tire(), { id: 'tire-1', name: 'First tire', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a tire under the next id. */
  create(createTireDto: CreateTireDto): Tire {
    this.lastId += 1;
    const row = Object.assign(new Tire(), createTireDto, { id: `tire-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every tire. */
  findAll(): Tire[] {
    return [...this.rows.values()];
  }

  /** One tire; a 404 for an id the shop has not. */
  findOne(id: string): Tire {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Tire ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a tire. */
  update(id: string, updateTireDto: UpdateTireDto): Tire {
    return Object.assign(this.findOne(id), updateTireDto);
  }

  /** Removes a tire; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Tire ${id} not found`);
    }
  }
}
