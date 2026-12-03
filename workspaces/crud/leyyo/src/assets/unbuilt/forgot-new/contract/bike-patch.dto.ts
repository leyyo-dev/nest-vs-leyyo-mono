import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../../../shop/namespace.ts';
import { NewBikeDto } from './new-bike.dto.ts';

/** The changed fields of a bike and its id. */
@Fqn(FQN)
export class BikePatchDto extends PartialType(NewBikeDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
