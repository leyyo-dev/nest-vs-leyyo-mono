import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** `POST /orders`: a part and how many of it. */
@Fqn(FQN.of('NewOrder'))
export class NewOrderDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer<{ min: 1, max: 100 }>')
  quantity!: number;
  @Field('leyyo.core.PlainText | undefined')
  note?: string;
}

/** A placed order, as the handler writes it. */
export interface PlacedOrder {
  sku: string;
  quantity: number;
}

/** A placed order. */
@Fqn(FQN.of('PlacedOrder'))
export class PlacedOrderDto implements PlacedOrder {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
