import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The memory of the process as Node.js reports it, in bytes. */
export interface Memory {
  rss: number;
  heapUsed: number;
  heapTotal: number;
  external: number;
  arrayBuffers: number;
}

/** `process.memoryUsage()` of the application, read without a forced collection. */
@Fqn(FQN.of('Memory'))
export class MemoryDto implements Memory {
  @Field('leyyo.core.Integer')
  rss!: number;
  @Field('leyyo.core.Integer')
  heapUsed!: number;
  @Field('leyyo.core.Integer')
  heapTotal!: number;
  @Field('leyyo.core.Integer')
  external!: number;
  @Field('leyyo.core.Integer')
  arrayBuffers!: number;
}
