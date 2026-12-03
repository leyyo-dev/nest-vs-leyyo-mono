import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ShopGraphqlModule } from '../shop/graphql.module.ts';
import { StockGrpcController } from '../shop/stock.grpc.controller.ts';
import { StockController } from './stock.controller.ts';
import { StockGateway } from './stock.gateway.ts';
import { StockResolver } from './stock.resolver.ts';

/**
 * The first recipe of the throttler's documentation, alone: `ThrottlerGuard` as the `APP_GUARD`
 * of an application that also serves GraphQL, WebSocket and gRPC.
 */
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 10_000, limit: 5 }]), ShopGraphqlModule],
  controllers: [StockController, StockGrpcController],
  providers: [StockResolver, StockGateway, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
