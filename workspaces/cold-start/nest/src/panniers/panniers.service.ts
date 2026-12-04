import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePannierDto } from './dto/create-pannier.dto.ts';
import { UpdatePannierDto } from './dto/update-pannier.dto.ts';
import { Pannier } from './entities/pannier.entity.ts';

/** What the shop does with its panniers, kept in memory. */
@Injectable()
export class PanniersService {
  private readonly rows = new Map<string, Pannier>([
    [
      'pannier-1',
      Object.assign(new Pannier(), {
        id: 'pannier-1',
        name: 'First pannier',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a pannier under the next id. */
  create(createPannierDto: CreatePannierDto): Pannier {
    this.lastId += 1;
    const row = Object.assign(new Pannier(), createPannierDto, {
      id: `pannier-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every pannier. */
  findAll(): Pannier[] {
    return [...this.rows.values()];
  }

  /** One pannier; a 404 for an id the shop has not. */
  findOne(id: string): Pannier {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Pannier ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a pannier. */
  update(id: string, updatePannierDto: UpdatePannierDto): Pannier {
    return Object.assign(this.findOne(id), updatePannierDto);
  }

  /** Removes a pannier; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Pannier ${id} not found`);
    }
  }
}
