import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** An order, as a caller reads it. */
export interface Order {
  sku: string;
  status: string;
}

/** An order of the shop. */
@Fqn(FQN.of('Order'))
export class OrderDto implements Order {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.PlainText')
  status!: string;
}
