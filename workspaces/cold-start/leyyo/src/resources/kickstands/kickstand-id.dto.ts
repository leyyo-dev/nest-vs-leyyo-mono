import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a kickstand in the path. */
@Fqn(FQN)
export class KickstandIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  kickstandId!: string;
}
