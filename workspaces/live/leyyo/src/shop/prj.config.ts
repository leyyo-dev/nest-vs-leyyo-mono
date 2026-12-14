import { Config, Field } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The name of this process and the central application it listens to (`PRJ_*`). */
@Config(FQN.of('PrjConfig'), { prefix: 'PRJ' })
export class PrjConfig {
  /** `PRJ_POD`: the name of this process among the processes of the service. */
  @Field('leyyo.core.PlainText')
  pod = 'pod-a';
  /** `PRJ_HOOK_SERVER_URL`: the central application of the hub. */
  @Field('leyyo.core.PlainText')
  hookServerUrl = 'http://127.0.0.1:7263';
  /** `PRJ_HOOK_POLL_MS`: how often the hub's channels are polled. */
  @Field('leyyo.core.Integer')
  hookPollMs = 5000;
}
