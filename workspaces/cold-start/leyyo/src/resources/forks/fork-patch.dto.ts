import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewForkDto } from './new-fork.dto.ts';

/** The changed fields of a fork and its id. */
@Fqn(FQN)
export class ForkPatchDto extends PartialType(NewForkDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  forkId!: string;
}
