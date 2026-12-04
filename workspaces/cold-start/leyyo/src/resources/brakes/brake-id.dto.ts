import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a brake in the path. */
@Fqn(FQN)
export class BrakeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  brakeId!: string;
}
