import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { StockEventsClient } from '../shop/clients.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { CorrelationFilter } from './correlation.filter.ts';
import { CorrelationMiddleware } from './correlation.middleware.ts';
import { StockController } from './stock.controller.ts';
import { StockGrpcController } from './stock.grpc.controller.ts';
import { StockService } from './stock.service.ts';

/** Service B as documented: the same middleware, and the context handed down by hand. */
@Module({
  imports: [StockEventsClient],
  controllers: [StockController, StockGrpcController, TrailController],
  providers: [{ provide: APP_FILTER, useClass: CorrelationFilter }, StockService, TrailLog],
})
export class StockModule implements NestModule {
  /** Applies the middleware to every route. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
