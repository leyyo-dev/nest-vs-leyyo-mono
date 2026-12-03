import { Field, Fqn, Integer } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** `POST /orders`: a bike, how many of it, and where the receipt goes. */
@Fqn(FQN.of('NewOrder'))
export class NewOrderDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  @Integer({ min: 1 })
  quantity!: number;
  @Field('leyyo.core.Email')
  email!: string;
}

/** A taken order. */
export interface Order {
  readonly sku: string;
  readonly quantity: number;
}

/** A taken order on the wire. */
@Fqn(FQN.of('Order'))
export class OrderDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}

/** A path with a code: of a return's order, a coupon or a gift card. */
@Fqn(FQN.of('Code'))
export class CodeDto {
  @Field('leyyo.core.PlainText')
  code!: string;
}
