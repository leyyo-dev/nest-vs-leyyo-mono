import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ORDERS_IMPORTS } from '../shop/orders-imports.ts';
import { OUTBOX_STORE } from '../shop/outbox-store.provider.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { ClsAuthGuard } from './cls-auth.guard.ts';
import { ClsTrail } from './cls-trail.ts';
import { CorrelationFilter } from './correlation.filter.ts';
import { OrderResolver } from './order.resolver.ts';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';
import { OrdersGateway } from './orders.gateway.ts';
import { OutgoingContext } from './outgoing-context.ts';
import { PackOrderHandler } from './pack-order.handler.ts';
import { ShopClsModule } from './shop-cls.module.ts';
import { StockReservedHandler } from './stock-reserved.handler.ts';

/** Service A with nestjs-cls: the context in its store, written into what leaves by hand. */
@Module({
  imports: [ShopClsModule, ...ORDERS_IMPORTS],
  controllers: [OrdersController, StockReservedHandler, TrailController],
  providers: [
    { provide: APP_FILTER, useClass: CorrelationFilter },
    ClsAuthGuard,
    ClsTrail,
    OUTBOX_STORE,
    OrderResolver,
    OrderService,
    OrdersGateway,
    OutgoingContext,
    PackOrderHandler,
    TrailLog,
  ],
})
export class OrdersModule {}
