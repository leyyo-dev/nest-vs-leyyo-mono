import { HttpModule } from '@nestjs/axios';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CorrelationMiddleware } from '../hand/correlation.middleware.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';
import { RequestContext } from './request-context.ts';
import { ScopedTrail } from './scoped-trail.ts';
import { StockReservedHandler } from './stock-reserved.handler.ts';

/**
 * Service A with `Scope.REQUEST`: the same middleware for the id, and a request-scoped provider
 * that reads the context from the injected request, so no handler hands it down.
 */
@Module({
  imports: [
    HttpModule,
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
  ],
  controllers: [OrdersController, StockReservedHandler, TrailController],
  providers: [OrderService, RequestContext, ScopedTrail, TrailLog],
})
export class OrdersModule implements NestModule {
  /** Applies the middleware to every route. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
