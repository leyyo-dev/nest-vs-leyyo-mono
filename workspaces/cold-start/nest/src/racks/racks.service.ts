import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateRackDto } from './dto/create-rack.dto.ts';
import { UpdateRackDto } from './dto/update-rack.dto.ts';
import { Rack } from './entities/rack.entity.ts';

/** What the shop does with its racks, kept in memory. */
@Injectable()
export class RacksService {
  private readonly rows = new Map<string, Rack>([
    [
      'rack-1',
      Object.assign(new Rack(), { id: 'rack-1', name: 'First rack', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a rack under the next id. */
  create(createRackDto: CreateRackDto): Rack {
    this.lastId += 1;
    const row = Object.assign(new Rack(), createRackDto, { id: `rack-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every rack. */
  findAll(): Rack[] {
    return [...this.rows.values()];
  }

  /** One rack; a 404 for an id the shop has not. */
  findOne(id: string): Rack {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Rack ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a rack. */
  update(id: string, updateRackDto: UpdateRackDto): Rack {
    return Object.assign(this.findOne(id), updateRackDto);
  }

  /** Removes a rack; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Rack ${id} not found`);
    }
  }
}
