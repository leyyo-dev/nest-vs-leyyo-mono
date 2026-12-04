import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewBasketDto } from './new-basket.dto.ts';

/** The changed fields of a basket and its id. */
@Fqn(FQN)
export class BasketPatchDto extends PartialType(NewBasketDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  basketId!: string;
}
