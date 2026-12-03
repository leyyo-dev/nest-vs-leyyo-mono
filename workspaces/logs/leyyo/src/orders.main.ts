// The orders service: the checkout over HTTP for a signed-in customer (`SECURITY_JWT_SECRET`), a
// call to the stock service (`STOCK_REMOTE_BASE_URL`) and the placed order on Kafka
// (`BROKER_KAFKA_*`).
import './shop/guard.ts';
import '@leyyo/app-otel';
import './shop/log-setup.ts';
import './shop/app-setup.service.ts';
import './orders/http-client-setup.service.ts';
import './orders/orders.controller.ts';
import { lifecycle, runtimeInfo } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';
import { JwtSecurityProvider } from '@leyyo/security-jwt';

JwtSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();
BrokerKafka.configure(BROKER_KAFKA_CONFIG);
// Both services of the topic live in one package, so each entry names its service; a service in
// a package of its own gets the name of its package.json.
runtimeInfo.use({ name: '@velo/orders-service' });
await lifecycle.start();
