import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a fender in the path. */
@Fqn(FQN)
export class FenderIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  fenderId!: string;
}
