import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';

/** The fields of a new rental. */
@Fqn(FQN)
export class NewRentalDto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
