import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './leyyo/namespace.ts';

/** `POST /bikes`: what a shop may say about a new bike; the shop itself is not in it. */
@Fqn(FQN.of('NewBike'))
export class NewBikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}

/** `GET /bikes/:id` and `GET /labels/:id`. */
@Fqn(FQN.of('BikeId'))
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
