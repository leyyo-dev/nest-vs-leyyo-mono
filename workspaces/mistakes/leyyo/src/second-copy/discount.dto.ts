import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The discount of a bike. */
@Fqn(FQN.of('Discount'))
export class DiscountDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  percent!: number;
}

/** What the handler of a discount returns. */
export interface Discount {
  readonly bikeId: string;
  readonly percent: number;
}
