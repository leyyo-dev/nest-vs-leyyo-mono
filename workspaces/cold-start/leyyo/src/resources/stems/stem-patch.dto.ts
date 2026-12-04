import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewStemDto } from './new-stem.dto.ts';

/** The changed fields of a stem and its id. */
@Fqn(FQN)
export class StemPatchDto extends PartialType(NewStemDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  stemId!: string;
}
