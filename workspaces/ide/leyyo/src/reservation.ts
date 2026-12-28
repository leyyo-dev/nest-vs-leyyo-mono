import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** Bikes held back, with what they cost. */
@Fqn(FQN)
export class Reservation {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('leyyo.core.Integer')
  totalCents!: number;
  @Field('leyyo.core.PlainText')
  currency!: string;
}
