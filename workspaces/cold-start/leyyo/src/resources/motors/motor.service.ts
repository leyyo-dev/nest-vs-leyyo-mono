import { Injectable, NotFoundError } from '@leyyo/core';
import type { MotorPatchDto } from './motor-patch.dto.ts';
import type { MotorRecord } from './motor.record.ts';
import type { NewMotorDto } from './new-motor.dto.ts';

/** What the shop does with its motors, kept in memory. */
@Injectable()
export class MotorService {
  private readonly _rows = new Map<string, MotorRecord>([
    ['motor-1', { id: 'motor-1', name: 'First motor', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every motor. */
  list(): MotorRecord[] {
    return [...this._rows.values()];
  }

  /** One motor; a 404 for an id the shop has not. */
  one(id: string): MotorRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'motor', id });
    }
    return row;
  }

  /** Adds a motor under the next id. */
  create(input: NewMotorDto): MotorRecord {
    this._lastId += 1;
    const row: MotorRecord = {
      id: `motor-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a motor. */
  update(input: MotorPatchDto): MotorRecord {
    const before = this.one(input.motorId);
    const row: MotorRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a motor; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'motor', id });
    }
  }
}
