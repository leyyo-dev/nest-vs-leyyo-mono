import { Config, Field, Host, Port } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The application's place on the network (`PRJ_*`). */
@Config(FQN.of('PrjConfig'), { prefix: 'PRJ' })
export class PrjConfig {
  /** `PRJ_HOST`: the address the servers listen on. */
  @Field('leyyo.core.PlainText')
  @Host()
  host = '127.0.0.1';
  /** `PRJ_PORT`: the port of HTTP, GraphQL and WebSocket (7261, free in the Docker catalog). */
  @Field('leyyo.core.Integer')
  @Port()
  port = 7261;
  /** `PRJ_GRPC_PORT`: the port of gRPC (7263, free in the Docker catalog). */
  @Field('leyyo.core.Integer')
  @Port()
  grpcPort = 7263;
}
