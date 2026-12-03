import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The memory of the process outside the JavaScript heap, as the handler writes it. */
export interface Memory {
  /** The bytes of every `ArrayBuffer`, the buffers of Node.js among them. */
  arrayBuffers: number;
}

/** The memory of the process that holds buffers. */
@Fqn(FQN.of('Memory'))
export class MemoryDto implements Memory {
  @Field('leyyo.core.Integer')
  arrayBuffers!: number;
}
