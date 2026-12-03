// Service B, the stock: `POST /stock/reservations` over HTTP, `velo.shop.v1.StockService/ReadStock`
// over gRPC (`PRJ_GRPC_PORT`), and the event `stock-reserved` on Kafka (`BROKER_KAFKA_*`).
// Nothing in it reads, checks or sends a correlation id, a language or a caller.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/language-setup.service.ts';
import './shop/trail.controller.ts';
import './stock/grpc-setup.service.ts';
import './stock/stock.controller.ts';
import './stock/stock.grpc.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';

BrokerKafka.configure(BROKER_KAFKA_CONFIG);

await lifecycle.start();
