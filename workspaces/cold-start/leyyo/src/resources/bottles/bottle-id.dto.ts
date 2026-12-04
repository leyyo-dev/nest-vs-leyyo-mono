import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a bottle in the path. */
@Fqn(FQN)
export class BottleIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  bottleId!: string;
}
