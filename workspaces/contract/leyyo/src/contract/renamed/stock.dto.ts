import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** How many of a bike a branch has. */
@Fqn(FQN.of('Stock'))
export class StockDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText')
  branch!: string;
  @Field('leyyo.core.Integer')
  available!: number;
}
