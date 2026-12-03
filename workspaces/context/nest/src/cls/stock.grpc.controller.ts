import { Controller, UseInterceptors } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { ClsInterceptor } from 'nestjs-cls';
import { StockService } from './stock.service.ts';

/** The stock service over gRPC; the interceptor opens the store of a call from its metadata. */
@Controller()
@UseInterceptors(ClsInterceptor)
export class StockGrpcController {
  constructor(private readonly stock: StockService) {}

  /** Whether a bike is in stock. */
  @GrpcMethod('StockService', 'ReadStock')
  readStock(query: { bikeId: string }): { bikeId: string; isInStock: boolean } {
    return { bikeId: query.bikeId, isInStock: this.stock.has(query.bikeId) };
  }
}
