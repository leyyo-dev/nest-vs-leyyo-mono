import { Field } from '@leyyo/core';

/** `POST /orders` and `POST /orders/probe`: the article and how many of it. */
export class PlaceOrderDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
