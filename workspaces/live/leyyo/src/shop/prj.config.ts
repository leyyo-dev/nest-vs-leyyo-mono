import { Config, Field, Host, Port } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The application's place on the network and the central application it listens to (`PRJ_*`). */
@Config(FQN.of('PrjConfig'), { prefix: 'PRJ' })
export class PrjConfig {
  /** `PRJ_HOST`: the address the server listens on. */
  @Field('leyyo.core.PlainText')
  @Host()
  host = '127.0.0.1';
  /** `PRJ_PORT`: the port the server listens on (7261, free in the Docker catalog). */
  @Field('leyyo.core.Integer')
  @Port()
  port = 7261;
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
