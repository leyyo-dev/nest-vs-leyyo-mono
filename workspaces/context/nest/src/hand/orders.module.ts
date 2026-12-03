import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ORDERS_IMPORTS } from '../shop/orders-imports.ts';
import { OUTBOX_STORE } from '../shop/outbox-store.provider.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { CorrelationFilter } from './correlation.filter.ts';
import { CorrelationMiddleware } from './correlation.middleware.ts';
import { OrderResolver } from './order.resolver.ts';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';
import { OrdersGateway } from './orders.gateway.ts';
import { PackOrderHandler } from './pack-order.handler.ts';
import { StockReservedHandler } from './stock-reserved.handler.ts';

/** Service A as documented: a middleware for the id, and the context handed down by hand. */
@Module({
  imports: ORDERS_IMPORTS,
  controllers: [OrdersController, StockReservedHandler, TrailController],
  providers: [
    { provide: APP_FILTER, useClass: CorrelationFilter },
    OUTBOX_STORE,
    OrderResolver,
    OrderService,
    OrdersGateway,
    PackOrderHandler,
    TrailLog,
  ],
})
export class OrdersModule implements NestModule {
  /** Applies the middleware to every route, as the Middleware chapter does. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
