import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a rim in the path. */
@Fqn(FQN)
export class RimIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  rimId!: string;
}
