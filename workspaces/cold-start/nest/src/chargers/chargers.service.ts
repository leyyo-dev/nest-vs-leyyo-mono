import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateChargerDto } from './dto/create-charger.dto.ts';
import { UpdateChargerDto } from './dto/update-charger.dto.ts';
import { Charger } from './entities/charger.entity.ts';

/** What the shop does with its chargers, kept in memory. */
@Injectable()
export class ChargersService {
  private readonly rows = new Map<string, Charger>([
    [
      'charger-1',
      Object.assign(new Charger(), {
        id: 'charger-1',
        name: 'First charger',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a charger under the next id. */
  create(createChargerDto: CreateChargerDto): Charger {
    this.lastId += 1;
    const row = Object.assign(new Charger(), createChargerDto, {
      id: `charger-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every charger. */
  findAll(): Charger[] {
    return [...this.rows.values()];
  }

  /** One charger; a 404 for an id the shop has not. */
  findOne(id: string): Charger {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Charger ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a charger. */
  update(id: string, updateChargerDto: UpdateChargerDto): Charger {
    return Object.assign(this.findOne(id), updateChargerDto);
  }

  /** Removes a charger; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Charger ${id} not found`);
    }
  }
}
