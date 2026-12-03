import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the desk tells a customer about a bike. */
@Fqn(FQN.of('DeskStock'))
export class DeskStockDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
