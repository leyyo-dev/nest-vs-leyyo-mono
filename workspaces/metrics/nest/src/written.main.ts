// The community row with what the developer writes for the rest: the metrics of the HTTP and the
// Kafka handlers (`written/shop-metrics.ts`, `written/metrics.interceptor.ts`) and a token in
// front of `/metrics` (`written/metrics.controller.ts`, `written/metrics-token.guard.ts`).
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { connectKafka } from './shop/kafka.ts';
import { ShopModule } from './shop/shop.module.ts';
import { MetricsController } from './written/metrics.controller.ts';
import { MetricsInterceptor } from './written/metrics.interceptor.ts';
import { SHOP_METRICS } from './written/shop-metrics.ts';

/** The shop, the module with the guarded controller, the metrics and their interceptor. */
@Module({
  imports: [ShopModule, PrometheusModule.register({ controller: MetricsController })],
  providers: [...SHOP_METRICS, { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor }],
})
class WrittenShopModule {}

// Without `inheritAppConfig` the interceptor is not called for the Kafka handlers.
await bootstrap(WrittenShopModule, (app) => connectKafka(app, true));
