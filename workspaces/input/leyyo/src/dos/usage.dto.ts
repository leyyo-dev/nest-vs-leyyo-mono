import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the handler of the usage route returns. */
export interface Usage {
  readonly cpuMicros: number;
  readonly rssBytes: number;
  readonly peakRssBytes: number;
}

/** What the process used so far, as Node.js reports it. */
@Fqn(FQN.of('Usage'))
export class UsageDto {
  /** `process.cpuUsage()`: user and system time together, in microseconds. */
  @Field('leyyo.core.Integer')
  cpuMicros!: number;
  /** `process.memoryUsage.rss()`, in bytes. */
  @Field('leyyo.core.Integer')
  rssBytes!: number;
  /** `process.resourceUsage().maxRSS`, the highest RSS of the process so far, in bytes. */
  @Field('leyyo.core.Integer')
  peakRssBytes!: number;
}
