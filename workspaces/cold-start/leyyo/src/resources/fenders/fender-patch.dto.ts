import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewFenderDto } from './new-fender.dto.ts';

/** The changed fields of a fender and its id. */
@Fqn(FQN)
export class FenderPatchDto extends PartialType(NewFenderDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  fenderId!: string;
}
