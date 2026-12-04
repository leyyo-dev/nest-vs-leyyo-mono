import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** One event of the stock feed. */
export interface Tick {
  /** The place of the event in its feed, from 1; the id of the event. */
  seq: number;
  /** The text of the event; its length is the size the scenario asked for. */
  note: string;
}

/** One event of the stock feed, as it is sent. */
@Fqn(FQN.of('Tick'))
export class TickDto implements Tick {
  @Field('leyyo.core.Integer')
  seq!: number;
  @Field('leyyo.core.PlainText')
  note!: string;
}
