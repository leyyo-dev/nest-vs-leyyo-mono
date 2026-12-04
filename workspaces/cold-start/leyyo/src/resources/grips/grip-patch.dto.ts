import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewGripDto } from './new-grip.dto.ts';

/** The changed fields of a grip and its id. */
@Fqn(FQN)
export class GripPatchDto extends PartialType(NewGripDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  gripId!: string;
}
