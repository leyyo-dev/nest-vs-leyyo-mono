import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The stock of a model. */
export interface Stock {
  model: string;
  count: number;
}

/** The stock of a model. */
@Fqn(FQN.of('Stock'))
export class StockDto implements Stock {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  count!: number;
}
