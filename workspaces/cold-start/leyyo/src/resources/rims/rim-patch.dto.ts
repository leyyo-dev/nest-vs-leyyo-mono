import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewRimDto } from './new-rim.dto.ts';

/** The changed fields of a rim and its id. */
@Fqn(FQN)
export class RimPatchDto extends PartialType(NewRimDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  rimId!: string;
}
