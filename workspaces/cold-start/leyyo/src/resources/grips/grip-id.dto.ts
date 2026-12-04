import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a grip in the path. */
@Fqn(FQN)
export class GripIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  gripId!: string;
}
