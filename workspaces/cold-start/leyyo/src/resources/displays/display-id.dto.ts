import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a display in the path. */
@Fqn(FQN)
export class DisplayIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  displayId!: string;
}
