import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a fork in the path. */
@Fqn(FQN)
export class ForkIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  forkId!: string;
}
