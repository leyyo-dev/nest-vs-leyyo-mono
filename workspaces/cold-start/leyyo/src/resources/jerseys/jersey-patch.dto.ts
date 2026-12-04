import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewJerseyDto } from './new-jersey.dto.ts';

/** The changed fields of a jersey and its id. */
@Fqn(FQN)
export class JerseyPatchDto extends PartialType(NewJerseyDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  jerseyId!: string;
}
