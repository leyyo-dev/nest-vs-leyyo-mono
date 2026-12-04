import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTubeDto } from './dto/create-tube.dto.ts';
import { UpdateTubeDto } from './dto/update-tube.dto.ts';
import { Tube } from './entities/tube.entity.ts';

/** What the shop does with its tubes, kept in memory. */
@Injectable()
export class TubesService {
  private readonly rows = new Map<string, Tube>([
    [
      'tube-1',
      Object.assign(new Tube(), { id: 'tube-1', name: 'First tube', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a tube under the next id. */
  create(createTubeDto: CreateTubeDto): Tube {
    this.lastId += 1;
    const row = Object.assign(new Tube(), createTubeDto, { id: `tube-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every tube. */
  findAll(): Tube[] {
    return [...this.rows.values()];
  }

  /** One tube; a 404 for an id the shop has not. */
  findOne(id: string): Tube {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Tube ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a tube. */
  update(id: string, updateTubeDto: UpdateTubeDto): Tube {
    return Object.assign(this.findOne(id), updateTubeDto);
  }

  /** Removes a tube; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Tube ${id} not found`);
    }
  }
}
