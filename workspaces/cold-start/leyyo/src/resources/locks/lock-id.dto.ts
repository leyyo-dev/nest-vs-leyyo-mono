import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a lock in the path. */
@Fqn(FQN)
export class LockIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  lockId!: string;
}
