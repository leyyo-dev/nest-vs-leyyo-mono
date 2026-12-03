import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** `POST /quotes/:run/steps`: the run in the path and the article in the JSON body. */
export class CountBodyDto {
  @Path()
  @Field('leyyo.core.PlainText')
  run!: string;
  @Field('leyyo.core.PlainText')
  sku!: string;
}
