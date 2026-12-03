import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { StockGrpcController } from './stock.grpc.controller.ts';

/** What the throttler's own guard does on a gRPC method, which its documentation does not name. */
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 10_000, limit: 5 }])],
  controllers: [StockGrpcController],
})
export class AppModule {}
