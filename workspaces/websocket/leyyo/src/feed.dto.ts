import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** `POST /orders`: an order for the feed. */
@Fqn(FQN.of('OrderInput'))
export class OrderDto {
  @Field('leyyo.core.PlainText')
  text!: string;
}

/** What the scenarios read of the feed: the listeners of its source and the open connections. */
export interface FeedProbe {
  listeners: number;
  connections: number;
}

/** The listeners of the order source and the open connections of the process. */
@Fqn(FQN.of('FeedProbe'))
export class FeedProbeDto implements FeedProbe {
  @Field('leyyo.core.Integer')
  listeners!: number;
  @Field('leyyo.core.Integer')
  connections!: number;
}
