import { Transform } from 'class-transformer';
import type { Part } from './part.ts';

/** A part of the catalog as a label prints it: the `sku` in lower case when it is serialized. */
export class LabeledPart implements Part {
  @Transform(({ value }: { value: string }) => value.toLowerCase())
  sku: string;
  name: string;
  priceCents: number;
}
