import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a pump in the path. */
@Fqn(FQN)
export class PumpIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  pumpId!: string;
}
