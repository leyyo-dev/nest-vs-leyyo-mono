import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './namespace.ts';

/** `GET /bikes/:id`. */
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}

/** A bike as the shop shows it: no cost. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
