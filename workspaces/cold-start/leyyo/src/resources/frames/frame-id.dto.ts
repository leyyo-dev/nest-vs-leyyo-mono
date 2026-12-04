import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a frame in the path. */
@Fqn(FQN)
export class FrameIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  frameId!: string;
}
