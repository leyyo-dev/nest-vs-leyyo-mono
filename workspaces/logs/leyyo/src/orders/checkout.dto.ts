import { Field, Fqn, Pii } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `POST /orders/:orderId/checkout`: what a customer pays for; the address is personal data. */
@Fqn(FQN.of('Checkout'))
export class CheckoutDto {
  @Path()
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

/** The answer of a checkout, as the handler returns it. */
export interface Placed {
  readonly orderId: string;
  readonly reservationId: string;
}

/** The answer of a checkout. */
@Fqn(FQN.of('Placed'))
export class PlacedDto implements Placed {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.PlainText')
  reservationId!: string;
}
