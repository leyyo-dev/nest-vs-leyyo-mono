import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewRackDto } from './new-rack.dto.ts';

/** The changed fields of a rack and its id. */
@Fqn(FQN)
export class RackPatchDto extends PartialType(NewRackDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  rackId!: string;
}
