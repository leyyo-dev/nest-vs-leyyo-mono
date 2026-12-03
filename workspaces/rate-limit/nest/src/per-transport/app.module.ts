import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ShopGraphqlModule } from '../shop/graphql.module.ts';
import { StockGrpcController } from '../shop/stock.grpc.controller.ts';
import { StockController } from './stock.controller.ts';
import { StockGateway } from './stock.gateway.ts';
import { StockResolver } from './stock.resolver.ts';

/**
 * The stock of the shop on four transports, 5 calls in 10 seconds: a guard per transport, as the
 * throttler's documentation binds them (a WebSocket guard cannot be an `APP_GUARD`).
 */
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 10_000, limit: 5 }]), ShopGraphqlModule],
  controllers: [StockController, StockGrpcController],
  providers: [StockResolver, StockGateway],
})
export class AppModule {}
