import { Field, Fqn, Integer } from '@leyyo/core';
import { Body, Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `PATCH /orders/:orderId`: the new quantity of the order's line. */
@Fqn(FQN.of('OrderChange'))
export class OrderChangeDto {
  @Path()
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Body()
  @Field('leyyo.core.Integer')
  @Integer({ min: 1 })
  quantity!: number;
}

/** The order after the change. */
export interface Order {
  readonly orderId: string;
  readonly quantity: number;
}

/** The order on the wire. */
@Fqn(FQN.of('Order'))
export class OrderDto {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
