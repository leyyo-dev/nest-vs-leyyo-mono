import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** How many of an article are left, as a caller reads it. */
export interface Stock {
  sku: string;
  available: number;
}

/** How many of an article are left. */
@Fqn(FQN.of('Stock'))
export class StockDto implements Stock {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  available!: number;
}
