import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a shifter in the path. */
@Fqn(FQN)
export class ShifterIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  shifterId!: string;
}
