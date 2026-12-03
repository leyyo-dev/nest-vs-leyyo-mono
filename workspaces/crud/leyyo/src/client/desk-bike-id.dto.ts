import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** The id of a bike in a path of the desk. */
@Fqn(FQN)
export class DeskBikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
