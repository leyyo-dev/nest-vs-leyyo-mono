import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A bike of the shop, as release 2 answers it: the price in cents and its currency. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
  @Field('leyyo.core.PlainText')
  currency!: string;
}

/** A row of `bikes`, as the statement of the repository reads it. */
export interface Bike {
  readonly id: number;
  readonly name: string;
  readonly priceCents: number;
  readonly currency: string;
}
