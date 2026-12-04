import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a pannier in the path. */
@Fqn(FQN)
export class PannierIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  pannierId!: string;
}
