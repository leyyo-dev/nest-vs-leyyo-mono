import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateHubDto } from './dto/create-hub.dto.ts';
import { UpdateHubDto } from './dto/update-hub.dto.ts';
import { Hub } from './entities/hub.entity.ts';

/** What the shop does with its hubs, kept in memory. */
@Injectable()
export class HubsService {
  private readonly rows = new Map<string, Hub>([
    ['hub-1', Object.assign(new Hub(), { id: 'hub-1', name: 'First hub', price: 1900, stock: 3 })],
  ]);
  private lastId = 1;

  /** Adds a hub under the next id. */
  create(createHubDto: CreateHubDto): Hub {
    this.lastId += 1;
    const row = Object.assign(new Hub(), createHubDto, { id: `hub-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every hub. */
  findAll(): Hub[] {
    return [...this.rows.values()];
  }

  /** One hub; a 404 for an id the shop has not. */
  findOne(id: string): Hub {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Hub ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a hub. */
  update(id: string, updateHubDto: UpdateHubDto): Hub {
    return Object.assign(this.findOne(id), updateHubDto);
  }

  /** Removes a hub; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Hub ${id} not found`);
    }
  }
}
