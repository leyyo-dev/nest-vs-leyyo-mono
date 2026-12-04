import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewHelmetDto } from './new-helmet.dto.ts';

/** The changed fields of a helmet and its id. */
@Fqn(FQN)
export class HelmetPatchDto extends PartialType(NewHelmetDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  helmetId!: string;
}
