import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** `GET /desk/bikes/:bikeId`. */
export class DeskBikeDto {
  @Path()
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
