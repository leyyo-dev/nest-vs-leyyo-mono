import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the desk takes for a new bike. */
@Fqn(FQN)
export class DeskNewBikeDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
