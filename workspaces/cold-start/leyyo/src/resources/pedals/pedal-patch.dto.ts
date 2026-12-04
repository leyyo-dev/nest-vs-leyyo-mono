import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewPedalDto } from './new-pedal.dto.ts';

/** The changed fields of a pedal and its id. */
@Fqn(FQN)
export class PedalPatchDto extends PartialType(NewPedalDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  pedalId!: string;
}
