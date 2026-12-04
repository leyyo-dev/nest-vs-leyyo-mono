import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a bell in the path. */
@Fqn(FQN)
export class BellIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  bellId!: string;
}
