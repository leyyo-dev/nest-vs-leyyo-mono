import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateMotorDto } from './dto/create-motor.dto.ts';
import { UpdateMotorDto } from './dto/update-motor.dto.ts';
import { Motor } from './entities/motor.entity.ts';

/** What the shop does with its motors, kept in memory. */
@Injectable()
export class MotorsService {
  private readonly rows = new Map<string, Motor>([
    [
      'motor-1',
      Object.assign(new Motor(), { id: 'motor-1', name: 'First motor', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a motor under the next id. */
  create(createMotorDto: CreateMotorDto): Motor {
    this.lastId += 1;
    const row = Object.assign(new Motor(), createMotorDto, { id: `motor-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every motor. */
  findAll(): Motor[] {
    return [...this.rows.values()];
  }

  /** One motor; a 404 for an id the shop has not. */
  findOne(id: string): Motor {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Motor ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a motor. */
  update(id: string, updateMotorDto: UpdateMotorDto): Motor {
    return Object.assign(this.findOne(id), updateMotorDto);
  }

  /** Removes a motor; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Motor ${id} not found`);
    }
  }
}
