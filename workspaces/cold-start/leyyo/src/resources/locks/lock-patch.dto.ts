import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewLockDto } from './new-lock.dto.ts';

/** The changed fields of a lock and its id. */
@Fqn(FQN)
export class LockPatchDto extends PartialType(NewLockDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  lockId!: string;
}
