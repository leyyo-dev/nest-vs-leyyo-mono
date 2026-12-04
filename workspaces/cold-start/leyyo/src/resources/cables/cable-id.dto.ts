import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a cable in the path. */
@Fqn(FQN)
export class CableIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  cableId!: string;
}
