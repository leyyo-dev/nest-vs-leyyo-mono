import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import type { Burst } from './ticker.ts';

/** `POST /ticker/bursts`: what the ticker makes, in the JSON body. */
export class BurstDto implements Burst {
  @Field('leyyo.core.Integer')
  count!: number;
  @Field('leyyo.core.Integer')
  bytes!: number;
  @Field('leyyo.core.Integer')
  everyMs!: number;
}

/** What the ticker made so far. */
export interface Produced {
  produced: number;
}

/** What `GET /ticker` and `POST /ticker/bursts` answer. */
@Fqn(FQN.of('Produced'))
export class ProducedDto implements Produced {
  @Field('leyyo.core.Integer')
  produced!: number;
}
