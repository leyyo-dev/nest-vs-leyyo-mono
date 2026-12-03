import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** `GET /orders/availability/:sku`. */
export class SkuPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  sku!: string;
}
