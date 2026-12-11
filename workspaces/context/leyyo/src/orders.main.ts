// Service A, the orders: `POST /orders` for a signed-in customer (a JWT, `SECURITY_JWT_SECRET`),
// which calls the stock service over HTTP and gRPC (`STOCK_REMOTE_*`), adds a job to the queue
// (pg-boss, `QUEUE_PGBOSS_*`, else `SQL_POSTGRES_*`) and triggers a job of the scheduler; it hears
// the stock's event on Kafka (`BROKER_KAFKA_*`), and answers the WebSocket message `orders.track`
// at `/ws` and the GraphQL query `order(sku)` at `/graphql`. Nothing in it reads, checks or sends
// a correlation id, a language or a caller.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/language-setup.service.ts';
import './shop/trail.controller.ts';
import './orders/clients-setup.service.ts';
import './orders/ws-setup.service.ts';
import '@leyyo/graphql-http';
import './orders/orders.controller.ts';
import './orders/orders.socket.ts';
import './orders/order.resolver.ts';
import './orders/stock-reserved.listener.ts';
import './orders/pack-order.worker.ts';
import './orders/restock.scheduler.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';
import { QUEUE_PGBOSS_CONFIG, QueuePgboss } from '@leyyo/queue-pgboss';
import { schedulers } from '@leyyo/scheduler';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { JwtSecurityProvider } from '@leyyo/security-jwt';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

JwtSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();
BrokerKafka.configure(BROKER_KAFKA_CONFIG);
SqlPostgres.configure(SQL_POSTGRES_CONFIG);
QueuePgboss.configure(QUEUE_PGBOSS_CONFIG);
// The runs of the one job are kept in memory, as the timeout of the NestJS rows is: outside
// development and test the scheduler starts on a memory store only with its reason stated.
schedulers.attachMemory('main', {
  memory: { reason: 'one pod; the restock run is triggered by an order and keeps no history' },
});
CronerProvider.create().attach();

await lifecycle.start();
