import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewBrakeDto } from './new-brake.dto.ts';

/** The changed fields of a brake and its id. */
@Fqn(FQN)
export class BrakePatchDto extends PartialType(NewBrakeDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  brakeId!: string;
}
