import { Injectable, NotFoundError } from '@leyyo/core';
import type { SensorPatchDto } from './sensor-patch.dto.ts';
import type { SensorRecord } from './sensor.record.ts';
import type { NewSensorDto } from './new-sensor.dto.ts';

/** What the shop does with its sensors, kept in memory. */
@Injectable()
export class SensorService {
  private readonly _rows = new Map<string, SensorRecord>([
    ['sensor-1', { id: 'sensor-1', name: 'First sensor', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every sensor. */
  list(): SensorRecord[] {
    return [...this._rows.values()];
  }

  /** One sensor; a 404 for an id the shop has not. */
  one(id: string): SensorRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'sensor', id });
    }
    return row;
  }

  /** Adds a sensor under the next id. */
  create(input: NewSensorDto): SensorRecord {
    this._lastId += 1;
    const row: SensorRecord = {
      id: `sensor-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a sensor. */
  update(input: SensorPatchDto): SensorRecord {
    const before = this.one(input.sensorId);
    const row: SensorRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a sensor; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'sensor', id });
    }
  }
}
