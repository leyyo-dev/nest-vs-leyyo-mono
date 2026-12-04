import { Injectable, NotFoundError } from '@leyyo/core';
import type { FramePatchDto } from './frame-patch.dto.ts';
import type { FrameRecord } from './frame.record.ts';
import type { NewFrameDto } from './new-frame.dto.ts';

/** What the shop does with its frames, kept in memory. */
@Injectable()
export class FrameService {
  private readonly _rows = new Map<string, FrameRecord>([
    ['frame-1', { id: 'frame-1', name: 'First frame', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every frame. */
  list(): FrameRecord[] {
    return [...this._rows.values()];
  }

  /** One frame; a 404 for an id the shop has not. */
  one(id: string): FrameRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'frame', id });
    }
    return row;
  }

  /** Adds a frame under the next id. */
  create(input: NewFrameDto): FrameRecord {
    this._lastId += 1;
    const row: FrameRecord = {
      id: `frame-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a frame. */
  update(input: FramePatchDto): FrameRecord {
    const before = this.one(input.frameId);
    const row: FrameRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a frame; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'frame', id });
    }
  }
}
