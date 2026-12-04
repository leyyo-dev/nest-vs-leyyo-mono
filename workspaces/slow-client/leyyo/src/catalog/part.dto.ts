import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A part of the catalog, as the handlers write it. */
export interface Part {
  sku: string;
  name: string;
  priceCents: number;
}

/** A part of the catalog. */
@Fqn(FQN.of('Part'))
export class PartDto implements Part {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
