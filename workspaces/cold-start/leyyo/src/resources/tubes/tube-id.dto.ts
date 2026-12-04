import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a tube in the path. */
@Fqn(FQN)
export class TubeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  tubeId!: string;
}
