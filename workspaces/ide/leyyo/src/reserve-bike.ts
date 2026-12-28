import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
// The class is named below by its FQN, a string: this import loads it, the next one is its type.
import './extra.ts';
import type { Extra } from './extra.ts';
import { FQN } from './leyyo/namespace.ts';

/** Bikes to hold back for a customer, with the extras. */
@Fqn(FQN)
export class ReserveBike {
  @Path()
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('velo.shop.Extra[]')
  extras!: Extra[];
}
