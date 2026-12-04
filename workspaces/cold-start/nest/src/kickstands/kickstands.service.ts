import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateKickstandDto } from './dto/create-kickstand.dto.ts';
import { UpdateKickstandDto } from './dto/update-kickstand.dto.ts';
import { Kickstand } from './entities/kickstand.entity.ts';

/** What the shop does with its kickstands, kept in memory. */
@Injectable()
export class KickstandsService {
  private readonly rows = new Map<string, Kickstand>([
    [
      'kickstand-1',
      Object.assign(new Kickstand(), {
        id: 'kickstand-1',
        name: 'First kickstand',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a kickstand under the next id. */
  create(createKickstandDto: CreateKickstandDto): Kickstand {
    this.lastId += 1;
    const row = Object.assign(new Kickstand(), createKickstandDto, {
      id: `kickstand-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every kickstand. */
  findAll(): Kickstand[] {
    return [...this.rows.values()];
  }

  /** One kickstand; a 404 for an id the shop has not. */
  findOne(id: string): Kickstand {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Kickstand ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a kickstand. */
  update(id: string, updateKickstandDto: UpdateKickstandDto): Kickstand {
    return Object.assign(this.findOne(id), updateKickstandDto);
  }

  /** Removes a kickstand; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Kickstand ${id} not found`);
    }
  }
}
