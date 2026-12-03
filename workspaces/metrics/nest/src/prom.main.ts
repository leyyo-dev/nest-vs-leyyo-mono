// The community row: the shop with `@willsoto/nestjs-prometheus` as its README registers it. The
// module serves `/metrics` with the default metrics of the Prometheus client; nothing of the shop
// is measured until the developer writes it (`written.main.ts`).
import { Module } from '@nestjs/common';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { connectKafka } from './shop/kafka.ts';
import { ShopModule } from './shop/shop.module.ts';

/** The shop plus the module, nothing else. */
@Module({ imports: [ShopModule, PrometheusModule.register()] })
class PromShopModule {}

await bootstrap(PromShopModule, connectKafka);
