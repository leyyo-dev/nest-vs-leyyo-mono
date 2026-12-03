// The stock service: the reservations over HTTP, the listener of the placed orders on Kafka
// (`BROKER_KAFKA_*`) and the stock count every two seconds.
import './shop/guard.ts';
import '@leyyo/app-otel';
import './shop/log-setup.ts';
import './shop/app-setup.service.ts';
import './stock/stock.controller.ts';
import './stock/order-placed.listener.ts';
import './stock/stock-count.scheduler.ts';
import { lifecycle, runtimeInfo } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';
import { CronerProvider } from '@leyyo/scheduler-croner';

BrokerKafka.configure(BROKER_KAFKA_CONFIG);
CronerProvider.create().attach();
// Both services of the topic live in one package, so each entry names its service; a service in
// a package of its own gets the name of its package.json.
runtimeInfo.use({ name: '@velo/stock-service' });
await lifecycle.start();
