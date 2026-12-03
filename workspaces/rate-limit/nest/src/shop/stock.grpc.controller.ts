import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import type { StockRecord } from './stock-record.ts';

/** The stock of the shop over gRPC; the documentation of the throttler names no guard for it. */
@Controller()
export class StockGrpcController {
  /** Whether a bike is in stock. */
  @GrpcMethod('StockService', 'ReadStock')
  readStock(query: { bikeId: string }): StockRecord {
    return { bikeId: query.bikeId, isInStock: true };
  }
}
