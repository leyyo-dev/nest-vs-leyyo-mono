import { Field } from '@leyyo/core';

/** `POST /news`: a piece of news for the clients. */
export class NewsDto {
  @Field('leyyo.core.PlainText')
  text!: string;
}
