import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The bike a route is about. */
@Fqn(FQN.of('BikeId'))
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
