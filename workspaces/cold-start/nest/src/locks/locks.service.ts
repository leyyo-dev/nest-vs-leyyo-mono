import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateLockDto } from './dto/create-lock.dto.ts';
import { UpdateLockDto } from './dto/update-lock.dto.ts';
import { Lock } from './entities/lock.entity.ts';

/** What the shop does with its locks, kept in memory. */
@Injectable()
export class LocksService {
  private readonly rows = new Map<string, Lock>([
    [
      'lock-1',
      Object.assign(new Lock(), { id: 'lock-1', name: 'First lock', price: 1900, stock: 3 }),
    ],
  ]);
  private lastId = 1;

  /** Adds a lock under the next id. */
  create(createLockDto: CreateLockDto): Lock {
    this.lastId += 1;
    const row = Object.assign(new Lock(), createLockDto, { id: `lock-${String(this.lastId)}` });
    this.rows.set(row.id, row);
    return row;
  }

  /** Every lock. */
  findAll(): Lock[] {
    return [...this.rows.values()];
  }

  /** One lock; a 404 for an id the shop has not. */
  findOne(id: string): Lock {
    const row = this.rows.get(id);
    if (row === undefined) {
      throw new NotFoundException(`Lock ${id} not found`);
    }
    return row;
  }

  /** Changes the given fields of a lock. */
  update(id: string, updateLockDto: UpdateLockDto): Lock {
    return Object.assign(this.findOne(id), updateLockDto);
  }

  /** Removes a lock; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this.rows.delete(id)) {
      throw new NotFoundException(`Lock ${id} not found`);
    }
  }
}
