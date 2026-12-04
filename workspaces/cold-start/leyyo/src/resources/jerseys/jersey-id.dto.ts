import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a jersey in the path. */
@Fqn(FQN)
export class JerseyIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  jerseyId!: string;
}
