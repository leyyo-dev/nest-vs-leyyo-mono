import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a saddle in the path. */
@Fqn(FQN)
export class SaddleIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  saddleId!: string;
}
