import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateShifterDto } from './dto/create-shifter.dto.ts';
import { UpdateShifterDto } from './dto/update-shifter.dto.ts';
import { Shifter } from './entities/shifter.entity.ts';

/** What the shop does with its shifters, kept in memory. */
@Injectable()
export class ShiftersService {
  private readonly rows = new Map<string, Shifter>([
    [
      'shifter-1',
      Object.assign(new Shifter(), {
        id: 'shifter-1',
        name: 'First shifter',
        price: 1900,
        stock: 3,
      }),
    ],
  ]);
  private lastId = 1;

  /** Adds a shifter under the next id. */
  create(createShifterDto: CreateShifterDto): Shifter {
    this.lastId += 1;
    const row = Object.assign(new Shifter(), createShifterDto, {
      id: `shifter-${String(this.lastId)}`,
    });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every shifter. */
  findAll(): Shifter[] {
    return [...this.rows.values()];
  }

  /** One shifter; a 404 for an id the shop has not. */
  findOne(id: string): Shifter {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Shifter ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a shifter. */
  update(id: string, updateShifterDto: UpdateShifterDto): Shifter {
    return Object.assign(this.findOne(id), updateShifterDto);
  }

  /** Removes a shifter; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Shifter ${id} not found`);
    }
  }
}
