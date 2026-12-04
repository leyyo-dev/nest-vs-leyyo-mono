import { Field } from '@leyyo/core';

/** `GET /feed/shared`: the name the record of the reader is kept under. */
export class RunQueryDto {
  @Field('leyyo.core.PlainText')
  run!: string;
}
