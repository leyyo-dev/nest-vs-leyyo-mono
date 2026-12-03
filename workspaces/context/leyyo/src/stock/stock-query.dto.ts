import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The bike whose stock is asked for, as a caller writes it. */
export interface StockQuery {
  bikeId: string;
}

/** The bike whose stock is asked for. */
@Fqn(FQN.of('StockQuery'))
export class StockQueryDto implements StockQuery {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
