import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** The fields of a new pannier. */
@Fqn(FQN)
export class NewPannierDto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.Integer')
  stock!: number;
}
