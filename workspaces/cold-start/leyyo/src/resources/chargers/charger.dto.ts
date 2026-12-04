import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** A charger of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class ChargerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.Integer')
  stock!: number;
}
