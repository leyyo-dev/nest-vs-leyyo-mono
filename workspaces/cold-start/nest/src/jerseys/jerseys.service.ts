import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateJerseyDto } from './dto/create-jersey.dto.ts';
import { UpdateJerseyDto } from './dto/update-jersey.dto.ts';
import { Jersey } from './entities/jersey.entity.ts';

/** What the shop does with its jerseys, kept in memory. */
@Injectable()
export class JerseysService {
  private readonly rows = new Map<string, Jersey>([
    [
      'jersey-1',
      Object.assign(new Jersey(), { id: 'jersey-1', name: 'First jersey', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a jersey under the next id. */
  create(createJerseyDto: CreateJerseyDto): Jersey {
    this.lastId += 1;
    const row = Object.assign(new Jersey(), createJerseyDto, {
      id: `jersey-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every jersey. */
  findAll(): Jersey[] {
    return [...this.rows.values()];
  }

  /** One jersey; a 404 for an id the shop has not. */
  findOne(id: string): Jersey {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Jersey ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a jersey. */
  update(id: string, updateJerseyDto: UpdateJerseyDto): Jersey {
    return Object.assign(this.findOne(id), updateJerseyDto);
  }

  /** Removes a jersey; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Jersey ${id} not found`);
    }
  }
}
