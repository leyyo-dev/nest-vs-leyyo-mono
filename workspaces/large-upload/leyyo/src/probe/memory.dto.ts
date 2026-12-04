import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The memory and the processor time of the process, as the handler writes them. */
export interface Memory {
  rss: number;
  heapUsed: number;
  /** The bytes of every `ArrayBuffer`, the buffers of Node.js among them. */
  arrayBuffers: number;
  /** The processor time the process used since its start, user and system, in milliseconds. */
  cpuMs: number;
}

/** The memory and the processor time of the process. */
@Fqn(FQN.of('Memory'))
export class MemoryDto implements Memory {
  @Field('leyyo.core.Integer')
  rss!: number;
  @Field('leyyo.core.Integer')
  heapUsed!: number;
  @Field('leyyo.core.Integer')
  arrayBuffers!: number;
  @Field('leyyo.core.Integer')
  cpuMs!: number;
}
