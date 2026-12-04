import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateGripDto } from './dto/create-grip.dto.ts';
import { UpdateGripDto } from './dto/update-grip.dto.ts';
import { Grip } from './entities/grip.entity.ts';

/** What the shop does with its grips, kept in memory. */
@Injectable()
export class GripsService {
  private readonly rows = new Map<string, Grip>([
    [
      'grip-1',
      Object.assign(new Grip(), { id: 'grip-1', name: 'First grip', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a grip under the next id. */
  create(createGripDto: CreateGripDto): Grip {
    this.lastId += 1;
    const row = Object.assign(new Grip(), createGripDto, { id: `grip-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every grip. */
  findAll(): Grip[] {
    return [...this.rows.values()];
  }

  /** One grip; a 404 for an id the shop has not. */
  findOne(id: string): Grip {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Grip ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a grip. */
  update(id: string, updateGripDto: UpdateGripDto): Grip {
    return Object.assign(this.findOne(id), updateGripDto);
  }

  /** Removes a grip; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Grip ${id} not found`);
    }
  }
}
