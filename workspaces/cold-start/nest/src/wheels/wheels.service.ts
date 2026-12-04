import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateWheelDto } from './dto/create-wheel.dto.ts';
import { UpdateWheelDto } from './dto/update-wheel.dto.ts';
import { Wheel } from './entities/wheel.entity.ts';

/** What the shop does with its wheels, kept in memory. */
@Injectable()
export class WheelsService {
  private readonly rows = new Map<string, Wheel>([
    [
      'wheel-1',
      Object.assign(new Wheel(), { id: 'wheel-1', name: 'First wheel', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a wheel under the next id. */
  create(createWheelDto: CreateWheelDto): Wheel {
    this.lastId += 1;
    const row = Object.assign(new Wheel(), createWheelDto, { id: `wheel-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every wheel. */
  findAll(): Wheel[] {
    return [...this.rows.values()];
  }

  /** One wheel; a 404 for an id the shop has not. */
  findOne(id: string): Wheel {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Wheel ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a wheel. */
  update(id: string, updateWheelDto: UpdateWheelDto): Wheel {
    return Object.assign(this.findOne(id), updateWheelDto);
  }

  /** Removes a wheel; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Wheel ${id} not found`);
    }
  }
}
