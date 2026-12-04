import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewDisplayDto } from './new-display.dto.ts';

/** The changed fields of a display and its id. */
@Fqn(FQN)
export class DisplayPatchDto extends PartialType(NewDisplayDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  displayId!: string;
}
