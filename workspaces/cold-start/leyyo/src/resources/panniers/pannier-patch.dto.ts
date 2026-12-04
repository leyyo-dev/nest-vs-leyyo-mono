import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewPannierDto } from './new-pannier.dto.ts';

/** The changed fields of a pannier and its id. */
@Fqn(FQN)
export class PannierPatchDto extends PartialType(NewPannierDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  pannierId!: string;
}
