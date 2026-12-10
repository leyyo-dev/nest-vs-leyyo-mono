import { definePipe, Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import type { Part } from './part.dto.ts';

/** Writes a text in lower case on the copy that is sent; the stored value stays as it is. */
const LowercaseLabel = definePipe({
  fqn: FQN.of('LowercaseLabel'),
  mode: 'response',
  transform: (value) => (typeof value === 'string' ? value.toLowerCase() : value),
});

/** A part of the catalog as a label prints it: `PartDto` with the `sku` in lower case. */
@Fqn(FQN.of('LabeledPart'))
export class LabeledPartDto implements Part {
  @Field('leyyo.core.PlainText')
  @LowercaseLabel()
  sku!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
