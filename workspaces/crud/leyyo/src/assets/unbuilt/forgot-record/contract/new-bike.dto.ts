import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../../../shop/namespace.ts';

/** The fields of a new bike. */
@Fqn(FQN)
export class NewBikeDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText')
  color!: string;
}
