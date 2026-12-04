import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCassetteDto } from './dto/create-cassette.dto.ts';
import { UpdateCassetteDto } from './dto/update-cassette.dto.ts';
import { Cassette } from './entities/cassette.entity.ts';

/** What the shop does with its cassettes, kept in memory. */
@Injectable()
export class CassettesService {
  private readonly rows = new Map<string, Cassette>([
    [
      'cassette-1',
      Object.assign(new Cassette(), {
        id: 'cassette-1',
        name: 'First cassette',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a cassette under the next id. */
  create(createCassetteDto: CreateCassetteDto): Cassette {
    this.lastId += 1;
    const row = Object.assign(new Cassette(), createCassetteDto, {
      id: `cassette-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every cassette. */
  findAll(): Cassette[] {
    return [...this.rows.values()];
  }

  /** One cassette; a 404 for an id the shop has not. */
  findOne(id: string): Cassette {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Cassette ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a cassette. */
  update(id: string, updateCassetteDto: UpdateCassetteDto): Cassette {
    return Object.assign(this.findOne(id), updateCassetteDto);
  }

  /** Removes a cassette; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Cassette ${id} not found`);
    }
  }
}
