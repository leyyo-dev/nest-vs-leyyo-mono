import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../../leyyo/namespace.ts';

/** A rental of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class RentalDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}
