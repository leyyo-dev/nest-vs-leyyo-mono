import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the inventory behind this one is (`UPSTREAM_*`). */
@Config(FQN.of('UpstreamConfig'), { prefix: 'UPSTREAM' })
export class UpstreamConfig {
  /** `UPSTREAM_BASE_URL`: the address of the central inventory. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7261';
}
