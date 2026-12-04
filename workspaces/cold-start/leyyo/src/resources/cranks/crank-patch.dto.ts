import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewCrankDto } from './new-crank.dto.ts';

/** The changed fields of a crank and its id. */
@Fqn(FQN)
export class CrankPatchDto extends PartialType(NewCrankDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  crankId!: string;
}
