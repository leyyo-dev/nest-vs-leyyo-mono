import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateForkDto } from './dto/create-fork.dto.ts';
import { UpdateForkDto } from './dto/update-fork.dto.ts';
import { Fork } from './entities/fork.entity.ts';

/** What the shop does with its forks, kept in memory. */
@Injectable()
export class ForksService {
  private readonly rows = new Map<string, Fork>([
    [
      'fork-1',
      Object.assign(new Fork(), { id: 'fork-1', name: 'First fork', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a fork under the next id. */
  create(createForkDto: CreateForkDto): Fork {
    this.lastId += 1;
    const row = Object.assign(new Fork(), createForkDto, { id: `fork-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every fork. */
  findAll(): Fork[] {
    return [...this.rows.values()];
  }

  /** One fork; a 404 for an id the shop has not. */
  findOne(id: string): Fork {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Fork ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a fork. */
  update(id: string, updateForkDto: UpdateForkDto): Fork {
    return Object.assign(this.findOne(id), updateForkDto);
  }

  /** Removes a fork; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Fork ${id} not found`);
    }
  }
}
