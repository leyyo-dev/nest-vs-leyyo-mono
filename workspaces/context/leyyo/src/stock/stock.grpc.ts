import { Inject } from '@leyyo/core';
import { GrpcController } from '@leyyo/grpc';
import { Public } from '@leyyo/security';
import type { StockQuery } from './stock-query.dto.ts';
import { StockApi } from './stock.api.ts';
import type { Stock } from './stock.dto.ts';
import { StockService } from './stock.service.ts';

/** Serves the gRPC contract of the stock service. */
@GrpcController(StockApi)
@Public()
export class StockGrpc extends StockApi {
  @Inject(StockService)
  private accessor _stock!: StockService;

  /** Whether a bike is in stock. */
  override readStock(input: StockQuery): Promise<Stock> {
    return Promise.resolve({ bikeId: input.bikeId, isInStock: this._stock.has(input.bikeId) });
  }
}
