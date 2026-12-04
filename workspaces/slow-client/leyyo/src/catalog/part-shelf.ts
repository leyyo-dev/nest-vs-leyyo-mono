import { Injectable } from '@leyyo/core';
import type { Part } from './part.dto.ts';

/** The number of parts in the catalog: its JSON is about 11 MB, more than the socket buffers of a connection take. */
const PART_COUNT = 100_000;

/** The parts of the shop, made once at the first read. */
@Injectable()
export class PartShelf {
  private _parts: Part[] | undefined;

  /** Every part of the catalog. */
  all(): Part[] {
    this._parts ??= Array.from({ length: PART_COUNT }, (_, index) => ({
      sku: `VELO-${String(index).padStart(6, '0')}`,
      name: `Spare part number ${String(index)} of the Velo catalog, sold by the piece`,
      priceCents: 500 + (index % 900) * 10,
    }));
    return this._parts;
  }
}
