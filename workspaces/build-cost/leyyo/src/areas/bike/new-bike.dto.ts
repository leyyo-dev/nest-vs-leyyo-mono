import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';

/** The fields of a new bike. */
@Fqn(FQN)
export class NewBikeDto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
