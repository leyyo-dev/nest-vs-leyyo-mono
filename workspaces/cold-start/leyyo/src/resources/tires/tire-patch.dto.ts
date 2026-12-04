import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewTireDto } from './new-tire.dto.ts';

/** The changed fields of a tire and its id. */
@Fqn(FQN)
export class TirePatchDto extends PartialType(NewTireDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  tireId!: string;
}
