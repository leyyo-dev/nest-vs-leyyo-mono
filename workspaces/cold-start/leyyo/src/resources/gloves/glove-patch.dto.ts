import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewGloveDto } from './new-glove.dto.ts';

/** The changed fields of a glove and its id. */
@Fqn(FQN)
export class GlovePatchDto extends PartialType(NewGloveDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  gloveId!: string;
}
