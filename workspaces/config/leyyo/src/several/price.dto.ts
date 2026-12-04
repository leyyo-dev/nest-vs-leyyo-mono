import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The price of a bike; the union of `cents` names a type and the type it is part of. */
@Fqn(FQN.of('Price'))
export class PriceDto {
  @Field('number | leyyo.core.Integer')
  cents!: number;
  @Field('leyyo.core.PlainText')
  currency!: string;
}

/** What the handler of the price returns. */
export interface Price {
  readonly cents: number;
  readonly currency: string;
}
