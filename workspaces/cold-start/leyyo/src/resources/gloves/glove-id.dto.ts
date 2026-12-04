import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a glove in the path. */
@Fqn(FQN)
export class GloveIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  gloveId!: string;
}
