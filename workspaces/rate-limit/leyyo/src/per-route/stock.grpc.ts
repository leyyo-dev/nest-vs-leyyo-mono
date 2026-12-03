import { RateLimit } from '@leyyo/caller-limit';
import { GrpcController } from '@leyyo/grpc';
import { Public } from '@leyyo/security';
import { StockApi } from '../shop/stock.api.ts';
import type { StockQueryDto } from '../shop/stock.dto.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop, with the limit of the route itself, over gRPC. */
@GrpcController(StockApi)
@Public()
export class StockGrpc extends StockApi {
  /** Whether a bike is in stock. */
  @RateLimit({ points: 5, windowMs: 10_000 })
  override readStock(input: StockQueryDto): Promise<StockRecord> {
    return Promise.resolve({ bikeId: input.bikeId, isInStock: true });
  }
}
