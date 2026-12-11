// The shop both entries run: two HTTP routes, a Kafka listener, a queue worker on BullMQ, the
// bikes on PostgreSQL behind a Redis cache, and a job every two seconds. None of it names a metric.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/seen.controller.ts';
import './bikes/bikes.controller.ts';
import './bikes/stock-count.scheduler.ts';
import './orders/orders.controller.ts';
import './orders/stock.listener.ts';
import './orders/receipt.worker.ts';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';
import { CACHE_REDIS_CONFIG, CacheRedis } from '@leyyo/cache-redis';
import { QUEUE_BULLMQ_CONFIG, QueueBullmq } from '@leyyo/queue-bullmq';
import { schedulers } from '@leyyo/scheduler';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

BrokerKafka.configure(BROKER_KAFKA_CONFIG);
CacheRedis.configure(CACHE_REDIS_CONFIG);
QueueBullmq.configure(QUEUE_BULLMQ_CONFIG);
SqlPostgres.configure(SQL_POSTGRES_CONFIG);
// The runs of the stock count are kept in memory, as `@nestjs/schedule` keeps its jobs: outside
// development and test the scheduler starts on a memory store only with its reason stated.
schedulers.attachMemory('main', {
  memory: { reason: 'one pod; the stock count keeps no history and may run on every pod' },
});
CronerProvider.create().attach();
