import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a stem in the path. */
@Fqn(FQN)
export class StemIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  stemId!: string;
}
