import { Injectable, NotFoundError } from '@leyyo/core';
import type { ToolPatchDto } from './tool-patch.dto.ts';
import type { ToolRecord } from './tool.record.ts';
import type { NewToolDto } from './new-tool.dto.ts';

/** What the shop does with its tools, kept in memory. */
@Injectable()
export class ToolService {
  private readonly _rows = new Map<string, ToolRecord>([
    ['tool-1', { id: 'tool-1', name: 'First tool', price: 1900, stock: 3 }],
  ]);
  private _lastId = 1;

  /** Every tool. */
  list(): ToolRecord[] {
    return [...this._rows.values()];
  }

  /** One tool; a 404 for an id the shop has not. */
  one(id: string): ToolRecord {
    const row = this._rows.get(id);
    if (row === undefined) {
      throw new NotFoundError({ entity: 'tool', id });
    }
    return row;
  }

  /** Adds a tool under the next id. */
  create(input: NewToolDto): ToolRecord {
    this._lastId += 1;
    const row: ToolRecord = {
      id: `tool-${String(this._lastId)}`,
      name: input.name,
      price: input.price,
      stock: input.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Changes the given fields of a tool. */
  update(input: ToolPatchDto): ToolRecord {
    const before = this.one(input.toolId);
    const row: ToolRecord = {
      id: before.id,
      name: input.name ?? before.name,
      price: input.price ?? before.price,
      stock: input.stock ?? before.stock,
    };
    this._rows.set(row.id, row);
    return row;
  }

  /** Removes a tool; a 404 for an id the shop has not. */
  remove(id: string): void {
    if (!this._rows.delete(id)) {
      throw new NotFoundError({ entity: 'tool', id });
    }
  }
}
