import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** Something sold with a bike: a lock, a helmet. */
@Fqn(FQN)
export class Extra {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
