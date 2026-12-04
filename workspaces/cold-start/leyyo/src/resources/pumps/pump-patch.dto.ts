import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewPumpDto } from './new-pump.dto.ts';

/** The changed fields of a pump and its id. */
@Fqn(FQN)
export class PumpPatchDto extends PartialType(NewPumpDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  pumpId!: string;
}
