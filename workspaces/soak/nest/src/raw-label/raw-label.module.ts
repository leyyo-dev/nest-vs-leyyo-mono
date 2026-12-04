import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { AppModule } from '../app.module.ts';
import { SHOP_METRICS } from '../equipped/shop-metrics.ts';
import { RawLabelInterceptor } from './raw-label.interceptor.ts';

/** The shop with a `/metrics` endpoint whose `route` label is the address of the request. */
@Module({
  imports: [AppModule, PrometheusModule.register()],
  providers: [...SHOP_METRICS, { provide: APP_INTERCEPTOR, useClass: RawLabelInterceptor }],
})
export class RawLabelModule {}
