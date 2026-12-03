import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** How an order ended, as the handler writes it. */
export interface OrderResult {
  result: 'placed' | 'sold-out';
  reservationId?: string;
  sku?: string;
  available?: number;
}

/** How an order ended: `placed` with its reservation, or `sold-out` with what is left. */
@Fqn(FQN.of('OrderResult'))
export class OrderResultDto implements OrderResult {
  @Field("'placed' | 'sold-out'")
  result!: 'placed' | 'sold-out';
  @Field('leyyo.core.PlainText | undefined')
  reservationId?: string;
  @Field('leyyo.core.PlainText | undefined')
  sku?: string;
  @Field('leyyo.core.Integer | undefined')
  available?: number;
}
