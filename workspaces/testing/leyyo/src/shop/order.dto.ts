import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './namespace.ts';

/** `POST /orders/:id/confirm`: the order of the path and a note of the body. */
@Fqn(FQN.of('ConfirmOrder'))
export class ConfirmOrderDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  note!: string;
}

/** An order as the shop answers it. */
@Fqn(FQN.of('Order'))
export class OrderDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  status!: string;
  @Field('leyyo.core.PlainText | undefined')
  confirmedAt?: string | undefined;
  @Field('leyyo.core.PlainText | undefined')
  note?: string | undefined;
}
