import { Field, Fqn } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The bike whose stock is asked for. */
@Fqn(FQN.of('StockQuery'))
export class StockQueryDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}

/** Whether a bike is in stock. */
@Fqn(FQN.of('Stock'))
export class StockDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('boolean')
  isInStock!: boolean;
}
