import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** The id of a bike in the path. */
@Fqn(FQN.of('BikeId'))
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
