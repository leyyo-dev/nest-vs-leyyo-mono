import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCableDto } from './dto/create-cable.dto.ts';
import { UpdateCableDto } from './dto/update-cable.dto.ts';
import { Cable } from './entities/cable.entity.ts';

/** What the shop does with its cables, kept in memory. */
@Injectable()
export class CablesService {
  private readonly rows = new Map<string, Cable>([
    [
      'cable-1',
      Object.assign(new Cable(), { id: 'cable-1', name: 'First cable', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a cable under the next id. */
  create(createCableDto: CreateCableDto): Cable {
    this.lastId += 1;
    const row = Object.assign(new Cable(), createCableDto, { id: `cable-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every cable. */
  findAll(): Cable[] {
    return [...this.rows.values()];
  }

  /** One cable; a 404 for an id the shop has not. */
  findOne(id: string): Cable {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Cable ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a cable. */
  update(id: string, updateCableDto: UpdateCableDto): Cable {
    return Object.assign(this.findOne(id), updateCableDto);
  }

  /** Removes a cable; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Cable ${id} not found`);
    }
  }
}
