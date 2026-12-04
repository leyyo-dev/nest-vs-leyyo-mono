import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTrailerDto } from './dto/create-trailer.dto.ts';
import { UpdateTrailerDto } from './dto/update-trailer.dto.ts';
import { Trailer } from './entities/trailer.entity.ts';

/** What the shop does with its trailers, kept in memory. */
@Injectable()
export class TrailersService {
  private readonly rows = new Map<string, Trailer>([
    [
      'trailer-1',
      Object.assign(new Trailer(), {
        id: 'trailer-1',
        name: 'First trailer',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a trailer under the next id. */
  create(createTrailerDto: CreateTrailerDto): Trailer {
    this.lastId += 1;
    const row = Object.assign(new Trailer(), createTrailerDto, {
      id: `trailer-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every trailer. */
  findAll(): Trailer[] {
    return [...this.rows.values()];
  }

  /** One trailer; a 404 for an id the shop has not. */
  findOne(id: string): Trailer {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Trailer ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a trailer. */
  update(id: string, updateTrailerDto: UpdateTrailerDto): Trailer {
    return Object.assign(this.findOne(id), updateTrailerDto);
  }

  /** Removes a trailer; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Trailer ${id} not found`);
    }
  }
}
