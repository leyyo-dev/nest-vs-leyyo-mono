import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The first two bikes of a branch and how many it has in all. */
@Fqn(FQN.of('DeskBranchStock'))
export class DeskBranchStockDto {
  @Field('leyyo.core.Integer')
  total!: number;
  @Field('leyyo.core.PlainText[]')
  bikeIds!: string[];
}
