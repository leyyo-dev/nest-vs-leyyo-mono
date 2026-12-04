import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBatteryDto } from './dto/create-battery.dto.ts';
import { UpdateBatteryDto } from './dto/update-battery.dto.ts';
import { Battery } from './entities/battery.entity.ts';

/** What the shop does with its batteries, kept in memory. */
@Injectable()
export class BatteriesService {
  private readonly rows = new Map<string, Battery>([
    [
      'battery-1',
      Object.assign(new Battery(), {
        id: 'battery-1',
        name: 'First battery',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a battery under the next id. */
  create(createBatteryDto: CreateBatteryDto): Battery {
    this.lastId += 1;
    const row = Object.assign(new Battery(), createBatteryDto, {
      id: `battery-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every battery. */
  findAll(): Battery[] {
    return [...this.rows.values()];
  }

  /** One battery; a 404 for an id the shop has not. */
  findOne(id: string): Battery {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Battery ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a battery. */
  update(id: string, updateBatteryDto: UpdateBatteryDto): Battery {
    return Object.assign(this.findOne(id), updateBatteryDto);
  }

  /** Removes a battery; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Battery ${id} not found`);
    }
  }
}
