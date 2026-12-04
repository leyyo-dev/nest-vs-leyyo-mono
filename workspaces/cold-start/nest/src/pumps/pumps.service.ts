import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePumpDto } from './dto/create-pump.dto.ts';
import { UpdatePumpDto } from './dto/update-pump.dto.ts';
import { Pump } from './entities/pump.entity.ts';

/** What the shop does with its pumps, kept in memory. */
@Injectable()
export class PumpsService {
  private readonly rows = new Map<string, Pump>([
    [
      'pump-1',
      Object.assign(new Pump(), { id: 'pump-1', name: 'First pump', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a pump under the next id. */
  create(createPumpDto: CreatePumpDto): Pump {
    this.lastId += 1;
    const row = Object.assign(new Pump(), createPumpDto, { id: `pump-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every pump. */
  findAll(): Pump[] {
    return [...this.rows.values()];
  }

  /** One pump; a 404 for an id the shop has not. */
  findOne(id: string): Pump {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Pump ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a pump. */
  update(id: string, updatePumpDto: UpdatePumpDto): Pump {
    return Object.assign(this.findOne(id), updatePumpDto);
  }

  /** Removes a pump; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Pump ${id} not found`);
    }
  }
}
