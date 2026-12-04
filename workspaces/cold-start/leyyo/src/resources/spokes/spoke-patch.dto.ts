import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewSpokeDto } from './new-spoke.dto.ts';

/** The changed fields of a spoke and its id. */
@Fqn(FQN)
export class SpokePatchDto extends PartialType(NewSpokeDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  spokeId!: string;
}
