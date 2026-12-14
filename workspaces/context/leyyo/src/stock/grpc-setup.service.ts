import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { GrpcJsServerProvider } from '@leyyo/grpc-grpcjs';
import { PrjConfig } from '../shop/prj.config.ts';

/** Attaches the gRPC server on 127.0.0.1 and `PRJ_GRPC_PORT` once the config is loaded. */
@Injectable()
export class GrpcSetup {
  /** Attaches the server of `@grpc/grpc-js`. */
  @OnBootstrap()
  attach(): void {
    const prj = config.get(PrjConfig);
    GrpcJsServerProvider.create().grpc({ port: prj.grpcPort, host: '127.0.0.1' }).attach();
  }
}
