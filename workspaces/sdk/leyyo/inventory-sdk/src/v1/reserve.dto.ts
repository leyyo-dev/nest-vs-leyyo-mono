import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** Articles to hold back for an order, as a caller writes them. */
export interface Reserve {
  sku: string;
  quantity: number;
}

/** Articles to hold back for an order. */
@Fqn(FQN.of('Reserve'))
export class ReserveDto implements Reserve {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
