import { Field, Fqn, Pii } from '@leyyo/core';
import { Path, Query } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `POST /orders/:orderId/checkout*`: what a customer pays for; the two addresses are personal data. */
@Fqn(FQN.of('Checkout'))
export class CheckoutDto {
  @Path()
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Query()
  @Field('leyyo.core.Email')
  @Pii()
  notify!: string;
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('leyyo.core.Email')
  @Pii()
  email!: string;
}

/** The answer of a checkout. */
@Fqn(FQN.of('Placed'))
export class PlacedDto {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.PlainText')
  status!: string;
}

/** What the handlers return. */
export interface Placed {
  readonly orderId: string;
  readonly status: string;
}
