import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a mirror in the path. */
@Fqn(FQN)
export class MirrorIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  mirrorId!: string;
}
