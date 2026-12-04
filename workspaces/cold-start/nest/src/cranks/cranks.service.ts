import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCrankDto } from './dto/create-crank.dto.ts';
import { UpdateCrankDto } from './dto/update-crank.dto.ts';
import { Crank } from './entities/crank.entity.ts';

/** What the shop does with its cranks, kept in memory. */
@Injectable()
export class CranksService {
  private readonly rows = new Map<string, Crank>([
    [
      'crank-1',
      Object.assign(new Crank(), { id: 'crank-1', name: 'First crank', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a crank under the next id. */
  create(createCrankDto: CreateCrankDto): Crank {
    this.lastId += 1;
    const row = Object.assign(new Crank(), createCrankDto, { id: `crank-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every crank. */
  findAll(): Crank[] {
    return [...this.rows.values()];
  }

  /** One crank; a 404 for an id the shop has not. */
  findOne(id: string): Crank {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Crank ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a crank. */
  update(id: string, updateCrankDto: UpdateCrankDto): Crank {
    return Object.assign(this.findOne(id), updateCrankDto);
  }

  /** Removes a crank; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Crank ${id} not found`);
    }
  }
}
