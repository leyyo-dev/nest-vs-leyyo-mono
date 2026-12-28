import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** How many of an article are left and where, as a caller reads it. */
export interface Stock {
  sku: string;
  available: number;
  warehouse: string;
}

/** How many of an article are left; this version adds the warehouse that has them. */
@Fqn(FQN.of('Stock'))
export class StockDto implements Stock {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  available!: number;
  @Field('leyyo.core.PlainText')
  warehouse!: string;
}
