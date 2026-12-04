import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a rack in the path. */
@Fqn(FQN)
export class RackIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  rackId!: string;
}
