import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewShifterDto } from './new-shifter.dto.ts';

/** The changed fields of a shifter and its id. */
@Fqn(FQN)
export class ShifterPatchDto extends PartialType(NewShifterDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  shifterId!: string;
}
