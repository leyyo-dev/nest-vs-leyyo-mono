import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateHelmetDto } from './dto/create-helmet.dto.ts';
import { UpdateHelmetDto } from './dto/update-helmet.dto.ts';
import { Helmet } from './entities/helmet.entity.ts';

/** What the shop does with its helmets, kept in memory. */
@Injectable()
export class HelmetsService {
  private readonly rows = new Map<string, Helmet>([
    [
      'helmet-1',
      Object.assign(new Helmet(), { id: 'helmet-1', name: 'First helmet', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a helmet under the next id. */
  create(createHelmetDto: CreateHelmetDto): Helmet {
    this.lastId += 1;
    const row = Object.assign(new Helmet(), createHelmetDto, {
      id: `helmet-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every helmet. */
  findAll(): Helmet[] {
    return [...this.rows.values()];
  }

  /** One helmet; a 404 for an id the shop has not. */
  findOne(id: string): Helmet {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Helmet ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a helmet. */
  update(id: string, updateHelmetDto: UpdateHelmetDto): Helmet {
    return Object.assign(this.findOne(id), updateHelmetDto);
  }

  /** Removes a helmet; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Helmet ${id} not found`);
    }
  }
}
