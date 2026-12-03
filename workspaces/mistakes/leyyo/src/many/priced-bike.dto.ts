import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A bike with the currency of its price. */
@Fqn(FQN.of('PricedBike'))
export class PricedBikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
  @Field('leyyo.core.PlainText')
  currency!: string;
}

/** What the handler of a bike returns. */
export interface PricedBike {
  readonly id: string;
  readonly name: string;
  readonly priceCents: number;
  readonly currency: string;
}
