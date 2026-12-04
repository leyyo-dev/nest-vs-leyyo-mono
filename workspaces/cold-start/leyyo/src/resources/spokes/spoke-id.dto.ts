import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a spoke in the path. */
@Fqn(FQN)
export class SpokeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  spokeId!: string;
}
