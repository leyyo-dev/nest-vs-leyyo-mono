import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A quote, as the handlers write it. */
export interface Quote {
  sku: string;
  available: number;
}

/** A quote: how many of the article the shop can promise. */
@Fqn(FQN.of('Quote'))
export class QuoteDto implements Quote {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  available!: number;
}
