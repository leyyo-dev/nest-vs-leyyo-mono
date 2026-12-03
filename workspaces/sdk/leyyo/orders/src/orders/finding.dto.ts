import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What a reservation that failed looked like inside this service, as the handler writes it. */
export interface Finding {
  caught: string;
  isOutOfStock: boolean;
  name?: string;
  status?: number;
  sku?: string;
  available?: number;
  message?: string;
}

/**
 * What the `catch` of this service held after a reservation: the class of the value, whether it
 * is the `OutOfStockError` of the SDK, and what can be read from it.
 */
@Fqn(FQN.of('Finding'))
export class FindingDto implements Finding {
  @Field('leyyo.core.PlainText')
  caught!: string;
  @Field('boolean')
  isOutOfStock!: boolean;
  @Field('leyyo.core.PlainText | undefined')
  name?: string;
  @Field('leyyo.core.Integer | undefined')
  status?: number;
  @Field('leyyo.core.PlainText | undefined')
  sku?: string;
  @Field('leyyo.core.Integer | undefined')
  available?: number;
  @Field('leyyo.core.PlainText | undefined')
  message?: string;
}
