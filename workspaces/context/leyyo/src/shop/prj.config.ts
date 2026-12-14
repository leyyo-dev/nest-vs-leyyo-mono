import { Config, Field, Port } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The port of gRPC (`PRJ_*`); HTTP takes `PORT`, as the server reads it. */
@Config(FQN.of('PrjConfig'), { prefix: 'PRJ' })
export class PrjConfig {
  /** `PRJ_GRPC_PORT`: the port of gRPC (7263, free in the Docker catalog). */
  @Field('leyyo.core.Integer')
  @Port()
  grpcPort = 7263;
}
