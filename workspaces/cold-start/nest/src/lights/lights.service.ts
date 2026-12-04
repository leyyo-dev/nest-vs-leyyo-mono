import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateLightDto } from './dto/create-light.dto.ts';
import { UpdateLightDto } from './dto/update-light.dto.ts';
import { Light } from './entities/light.entity.ts';

/** What the shop does with its lights, kept in memory. */
@Injectable()
export class LightsService {
  private readonly rows = new Map<string, Light>([
    [
      'light-1',
      Object.assign(new Light(), { id: 'light-1', name: 'First light', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a light under the next id. */
  create(createLightDto: CreateLightDto): Light {
    this.lastId += 1;
    const row = Object.assign(new Light(), createLightDto, { id: `light-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every light. */
  findAll(): Light[] {
    return [...this.rows.values()];
  }

  /** One light; a 404 for an id the shop has not. */
  findOne(id: string): Light {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Light ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a light. */
  update(id: string, updateLightDto: UpdateLightDto): Light {
    return Object.assign(this.findOne(id), updateLightDto);
  }

  /** Removes a light; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Light ${id} not found`);
    }
  }
}
