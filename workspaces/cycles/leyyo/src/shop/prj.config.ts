import { Config, Field, Host, Port } from '@leyyo/core';
import { FQN } from '../namespace.ts';

/** The application's place on the network (`PRJ_*`). */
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
}
