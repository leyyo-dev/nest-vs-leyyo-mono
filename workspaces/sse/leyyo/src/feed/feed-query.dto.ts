import { Field } from '@leyyo/core';

/** `GET /feed/ticks`: the feed a scenario asks for, in the query. */
export class FeedQueryDto {
  /** The name its record is kept under. */
  @Field('leyyo.core.PlainText')
  run!: string;
  /** How many events the feed has. */
  @Field('leyyo.core.Integer')
  count!: number;
  /** The length of the text of one event. */
  @Field('leyyo.core.Integer')
  bytes!: number;
  /** The wait before each event. */
  @Field('leyyo.core.Integer')
  everyMs!: number;
}
