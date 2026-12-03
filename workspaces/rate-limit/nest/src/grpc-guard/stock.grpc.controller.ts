import { Controller, UseGuards } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over gRPC, behind the throttler's own guard as it is. */
@Controller()
@UseGuards(ThrottlerGuard)
export class StockGrpcController {
  /** Whether a bike is in stock. */
  @GrpcMethod('StockService', 'ReadStock')
  readStock(query: { bikeId: string }): StockRecord {
    return { bikeId: query.bikeId, isInStock: true };
  }
}
