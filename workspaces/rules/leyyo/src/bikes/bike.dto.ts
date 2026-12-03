import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A bike as the shop shows it. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}

/** `POST /bikes`. */
@Fqn(FQN.of('NewBike'))
export class NewBikeDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
