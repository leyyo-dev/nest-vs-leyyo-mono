import type { Metadata } from '@grpc/grpc-js';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { StockService } from './stock.service.ts';

/** The stock service over gRPC. */
@Controller()
export class StockGrpcController {
  constructor(private readonly stock: StockService) {}

  /** Whether a bike is in stock; the id and the language are read from the metadata of the call. */
  @GrpcMethod('StockService', 'ReadStock')
  readStock(query: { bikeId: string }, metadata: Metadata): { bikeId: string; isInStock: boolean } {
    const context = {
      correlationId: metadata.get('correlation-id')[0]?.toString(),
      language: metadata.get('accept-language')[0]?.toString(),
    };
    return { bikeId: query.bikeId, isInStock: this.stock.has(query.bikeId, context) };
  }
}
