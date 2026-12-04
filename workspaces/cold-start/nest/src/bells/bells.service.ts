import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBellDto } from './dto/create-bell.dto.ts';
import { UpdateBellDto } from './dto/update-bell.dto.ts';
import { Bell } from './entities/bell.entity.ts';

/** What the shop does with its bells, kept in memory. */
@Injectable()
export class BellsService {
  private readonly rows = new Map<string, Bell>([
    [
      'bell-1',
      Object.assign(new Bell(), { id: 'bell-1', name: 'First bell', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a bell under the next id. */
  create(createBellDto: CreateBellDto): Bell {
    this.lastId += 1;
    const row = Object.assign(new Bell(), createBellDto, { id: `bell-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every bell. */
  findAll(): Bell[] {
    return [...this.rows.values()];
  }

  /** One bell; a 404 for an id the shop has not. */
  findOne(id: string): Bell {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Bell ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a bell. */
  update(id: string, updateBellDto: UpdateBellDto): Bell {
    return Object.assign(this.findOne(id), updateBellDto);
  }

  /** Removes a bell; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Bell ${id} not found`);
    }
  }
}
