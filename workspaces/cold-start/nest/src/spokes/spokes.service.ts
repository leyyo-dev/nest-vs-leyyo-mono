import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSpokeDto } from './dto/create-spoke.dto.ts';
import { UpdateSpokeDto } from './dto/update-spoke.dto.ts';
import { Spoke } from './entities/spoke.entity.ts';

/** What the shop does with its spokes, kept in memory. */
@Injectable()
export class SpokesService {
  private readonly rows = new Map<string, Spoke>([
    [
      'spoke-1',
      Object.assign(new Spoke(), { id: 'spoke-1', name: 'First spoke', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a spoke under the next id. */
  create(createSpokeDto: CreateSpokeDto): Spoke {
    this.lastId += 1;
    const row = Object.assign(new Spoke(), createSpokeDto, { id: `spoke-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every spoke. */
  findAll(): Spoke[] {
    return [...this.rows.values()];
  }

  /** One spoke; a 404 for an id the shop has not. */
  findOne(id: string): Spoke {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Spoke ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a spoke. */
  update(id: string, updateSpokeDto: UpdateSpokeDto): Spoke {
    return Object.assign(this.findOne(id), updateSpokeDto);
  }

  /** Removes a spoke; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Spoke ${id} not found`);
    }
  }
}
