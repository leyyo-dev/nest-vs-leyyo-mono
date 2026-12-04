import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a motor in the path. */
@Fqn(FQN)
export class MotorIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  motorId!: string;
}
