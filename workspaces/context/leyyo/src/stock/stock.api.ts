import { Input, Output } from '@leyyo/core';
import { GrpcApi, Rpc, rpcContract } from '@leyyo/grpc';
import { stockServiceNumbers } from '../gen/stock-service.numbers.ts';
import { StockQueryDto, type StockQuery } from './stock-query.dto.ts';
import { StockDto, type Stock } from './stock.dto.ts';

/** The stock service over gRPC, code first: what its server serves and the orders service calls. */
@GrpcApi('velo.shop.v1.StockService', { numbers: stockServiceNumbers })
export class StockApi {
  /** Whether a bike is in stock. */
  @Rpc()
  @Input(StockQueryDto)
  @Output(StockDto)
  readStock(input: StockQuery): Promise<Stock> {
    return rpcContract(input);
  }
}
