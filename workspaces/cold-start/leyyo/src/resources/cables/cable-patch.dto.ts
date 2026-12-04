import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewCableDto } from './new-cable.dto.ts';

/** The changed fields of a cable and its id. */
@Fqn(FQN)
export class CablePatchDto extends PartialType(NewCableDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  cableId!: string;
}
