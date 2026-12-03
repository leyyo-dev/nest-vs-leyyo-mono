import { Input, Output } from '@leyyo/core';
import { GrpcApi, Rpc, rpcContract } from '@leyyo/grpc';
import { stockServiceNumbers } from '../gen/stock-service.numbers.ts';
import { StockDto, StockQueryDto } from './stock.dto.ts';

/** The stock of the shop over gRPC, code first: its `.proto` is `proto/velo/shop/v1`. */
@GrpcApi('velo.shop.v1.StockService', { numbers: stockServiceNumbers })
export class StockApi {
  /** Whether a bike is in stock. */
  @Rpc()
  @Input(StockQueryDto)
  @Output(StockDto)
  readStock(input: StockQueryDto): Promise<StockDto> {
    return rpcContract(input);
  }
}
