import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a pedal in the path. */
@Fqn(FQN)
export class PedalIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  pedalId!: string;
}
