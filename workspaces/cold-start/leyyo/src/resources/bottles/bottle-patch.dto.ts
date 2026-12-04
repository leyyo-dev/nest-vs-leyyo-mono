import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewBottleDto } from './new-bottle.dto.ts';

/** The changed fields of a bottle and its id. */
@Fqn(FQN)
export class BottlePatchDto extends PartialType(NewBottleDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  bottleId!: string;
}
