import type { Metadata } from '@grpc/grpc-js';
import type { Observable } from 'rxjs';

/** `velo.shop.v1.StockService` as `ClientGrpc.getService` gives it. */
export interface StockRpc {
  readStock(
    query: { bikeId: string },
    metadata?: Metadata,
  ): Observable<{ bikeId: string; isInStock: boolean }>;
}
