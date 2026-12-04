import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewTrailerDto } from './new-trailer.dto.ts';

/** The changed fields of a trailer and its id. */
@Fqn(FQN)
export class TrailerPatchDto extends PartialType(NewTrailerDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  trailerId!: string;
}
