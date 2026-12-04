import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a charger in the path. */
@Fqn(FQN)
export class ChargerIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  chargerId!: string;
}
