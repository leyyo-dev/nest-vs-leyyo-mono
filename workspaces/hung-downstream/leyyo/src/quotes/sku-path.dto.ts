import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** The article of a quote, in the path. */
export class SkuPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  sku!: string;
}
