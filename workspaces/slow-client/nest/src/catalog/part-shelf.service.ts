import { Injectable } from '@nestjs/common';
import { LabeledPart } from './labeled-part.ts';
import type { Part } from './part.ts';

/** The number of parts in the catalog: its JSON is about 11 MB, more than the socket buffers of a connection take. */
const PART_COUNT = 100_000;

/** The parts of the shop, made once at the first read. */
@Injectable()
export class PartShelfService {
  private parts: Part[] | undefined;
  private labeledParts: LabeledPart[] | undefined;

  /** Every part of the catalog. */
  all(): Part[] {
    this.parts ??= Array.from({ length: PART_COUNT }, (_, index) => ({
      sku: `VELO-${String(index).padStart(6, '0')}`,
      name: `Spare part number ${String(index)} of the Velo catalog, sold by the piece`,
      priceCents: 500 + (index % 900) * 10,
    }));
    return this.parts;
  }

  /** Every part as an instance of `LabeledPart`, made once at the first read too. */
  labeled(): LabeledPart[] {
    this.labeledParts ??= this.all().map((part) => Object.assign(new LabeledPart(), part));
    return this.labeledParts;
  }
}
