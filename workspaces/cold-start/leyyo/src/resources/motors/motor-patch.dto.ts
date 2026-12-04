import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewMotorDto } from './new-motor.dto.ts';

/** The changed fields of a motor and its id. */
@Fqn(FQN)
export class MotorPatchDto extends PartialType(NewMotorDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  motorId!: string;
}
