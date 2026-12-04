import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePedalDto } from './dto/create-pedal.dto.ts';
import { UpdatePedalDto } from './dto/update-pedal.dto.ts';
import { Pedal } from './entities/pedal.entity.ts';

/** What the shop does with its pedals, kept in memory. */
@Injectable()
export class PedalsService {
  private readonly rows = new Map<string, Pedal>([
    [
      'pedal-1',
      Object.assign(new Pedal(), { id: 'pedal-1', name: 'First pedal', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a pedal under the next id. */
  create(createPedalDto: CreatePedalDto): Pedal {
    this.lastId += 1;
    const row = Object.assign(new Pedal(), createPedalDto, { id: `pedal-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every pedal. */
  findAll(): Pedal[] {
    return [...this.rows.values()];
  }

  /** One pedal; a 404 for an id the shop has not. */
  findOne(id: string): Pedal {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Pedal ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a pedal. */
  update(id: string, updatePedalDto: UpdatePedalDto): Pedal {
    return Object.assign(this.findOne(id), updatePedalDto);
  }

  /** Removes a pedal; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Pedal ${id} not found`);
    }
  }
}
