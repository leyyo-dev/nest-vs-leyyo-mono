import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** An order as the customer places it. */
@Fqn(FQN.of('PlaceOrder'))
export class PlaceOrderDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
