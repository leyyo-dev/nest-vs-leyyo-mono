import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Whether a bike is in stock, as a caller reads it. */
export interface Stock {
  bikeId: string;
  isInStock: boolean;
}

/** Whether a bike is in stock. */
@Fqn(FQN.of('Stock'))
export class StockDto implements Stock {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('boolean')
  isInStock!: boolean;
}
