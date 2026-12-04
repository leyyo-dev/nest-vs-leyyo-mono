import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The memory of the process and its running producers, as the handler reads them. */
export interface Memory {
  /** The JavaScript heap in use and the memory outside it (buffers), in bytes. */
  held: number;
  /** The resident set size of the process, in bytes. */
  rss: number;
  /** The producers of `/feed` that run now. */
  producers: number;
}

/** What `GET /probe/memory` answers. */
@Fqn(FQN.of('Memory'))
export class MemoryDto implements Memory {
  @Field('leyyo.core.Integer')
  held!: number;
  @Field('leyyo.core.Integer')
  rss!: number;
  @Field('leyyo.core.Integer')
  producers!: number;
}
