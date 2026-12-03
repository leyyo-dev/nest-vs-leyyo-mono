import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { CorrelationMiddleware } from '../hand/correlation.middleware.ts';
import { StockEventsClient } from '../shop/clients.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { RequestContext } from './request-context.ts';
import { ScopedTrail } from './scoped-trail.ts';
import { StockController } from './stock.controller.ts';
import { StockService } from './stock.service.ts';

/** Service B with `Scope.REQUEST`: the same middleware, and the request-scoped context. */
@Module({
  imports: [StockEventsClient],
  controllers: [StockController, TrailController],
  providers: [RequestContext, ScopedTrail, StockService, TrailLog],
})
export class StockModule implements NestModule {
  /** Applies the middleware to every route. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes('*');
  }
}
