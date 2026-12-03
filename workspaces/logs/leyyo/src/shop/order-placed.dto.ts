import { Field, Fqn, Pii } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The event of a placed order, as its publisher writes it. */
export interface OrderPlaced {
  orderId: string;
  sku: string;
  quantity: number;
  email: string;
}

/** The event of a placed order; the address of the customer is personal data. */
@Fqn(FQN.of('OrderPlaced'))
export class OrderPlacedDto implements OrderPlaced {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('leyyo.core.Email')
  @Pii()
  email!: string;
}
