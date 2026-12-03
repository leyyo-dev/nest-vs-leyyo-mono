import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { StockEventsClient } from '../shop/clients.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { TrailController } from '../shop/trail.controller.ts';
import { ClsTrail } from './cls-trail.ts';
import { CorrelationFilter } from './correlation.filter.ts';
import { ShopClsModule } from './shop-cls.module.ts';
import { StockController } from './stock.controller.ts';
import { StockGrpcController } from './stock.grpc.controller.ts';
import { StockService } from './stock.service.ts';

/** Service B with nestjs-cls. */
@Module({
  imports: [ShopClsModule, StockEventsClient],
  controllers: [StockController, StockGrpcController, TrailController],
  providers: [
    { provide: APP_FILTER, useClass: CorrelationFilter },
    ClsTrail,
    StockService,
    TrailLog,
  ],
})
export class StockModule {}
