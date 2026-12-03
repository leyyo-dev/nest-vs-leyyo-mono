import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../../../../shop/namespace.ts';

/** A bike of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class BikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText')
  color!: string;
}
