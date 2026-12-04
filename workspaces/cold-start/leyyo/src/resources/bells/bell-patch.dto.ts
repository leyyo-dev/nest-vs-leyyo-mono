import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewBellDto } from './new-bell.dto.ts';

/** The changed fields of a bell and its id. */
@Fqn(FQN)
export class BellPatchDto extends PartialType(NewBellDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  bellId!: string;
}
