import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a trailer in the path. */
@Fqn(FQN)
export class TrailerIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  trailerId!: string;
}
