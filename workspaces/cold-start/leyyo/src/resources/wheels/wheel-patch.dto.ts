import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewWheelDto } from './new-wheel.dto.ts';

/** The changed fields of a wheel and its id. */
@Fqn(FQN)
export class WheelPatchDto extends PartialType(NewWheelDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  wheelId!: string;
}
