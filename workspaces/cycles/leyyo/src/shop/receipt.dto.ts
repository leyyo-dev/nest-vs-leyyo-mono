import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /orders/:id/receipt`. */
export class OrderIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}

/** The receipt of an order: its total and whether it is paid. */
@Fqn(FQN.of('Receipt'))
export class ReceiptDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.Integer')
  totalCents!: number;
  @Field('boolean')
  isPaid!: boolean;
}
