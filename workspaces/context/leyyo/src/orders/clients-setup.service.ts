import { config, Injectable, OnBootstrap } from '@leyyo/core';
import { GrpcClient } from '@leyyo/grpc';
import { GrpcJsClientProvider } from '@leyyo/grpc-grpcjs';
import { FetchProvider } from '@leyyo/http-fetch';
import { StockApi } from '../stock/stock.api.ts';
import { StockRemoteConfig } from './stock-remote.config.ts';

/** Attaches what sends the outgoing calls: `fetch` for HTTP, `@grpc/grpc-js` for gRPC. */
@Injectable()
export class ClientsSetup {
  /** The stock service over gRPC, once the application started. */
  stock!: StockApi;

  /** Attaches both providers and the gRPC client of the stock contract. */
  @OnBootstrap()
  attach(): void {
    FetchProvider.create().client({ timeoutMs: 5_000 }).attach();
    GrpcJsClientProvider.create().client({ timeoutMs: 5_000 }).attach();
    this.stock = GrpcClient.create('stock')
      .contract(StockApi)
      .target(config.get(StockRemoteConfig).grpcTarget)
      .attach()
      .asContract(StockApi);
  }
}
