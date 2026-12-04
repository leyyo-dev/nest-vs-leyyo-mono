import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a wheel in the path. */
@Fqn(FQN)
export class WheelIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  wheelId!: string;
}
