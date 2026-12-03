import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `POST /entity/bikes/:id/sell`: the id of a bike of the entity row. */
@Fqn(FQN.of('EntityBikeId'))
export class EntityBikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
