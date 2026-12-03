const queue = new URL(process.env['QUEUE_BULLMQ_URL'] ?? 'redis://127.0.0.1:6379/1');

/**
 * Where the servers are, from the keys the Leyyo application reads: PostgreSQL (`SQL_POSTGRES_*`),
 * Kafka (`BROKER_KAFKA_BROKERS`), the cache (`CACHE_REDIS_URL`, `CACHE_REDIS_PREFIX`) and the
 * Redis of the queue (`QUEUE_BULLMQ_URL`, `QUEUE_BULLMQ_KEY_PREFIX`).
 */
export const ENV = {
  database: {
    host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
    port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
    database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
    username: process.env['SQL_POSTGRES_USER'] ?? '',
    password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
    schema: process.env['SAMPLE_SCHEMA'] ?? 'nvl_metrics',
  },
  kafkaBrokers: (process.env['BROKER_KAFKA_BROKERS'] ?? 'localhost:9092').split(';'),
  cache: {
    url: process.env['CACHE_REDIS_URL'] ?? 'redis://127.0.0.1:6379',
    prefix: process.env['CACHE_REDIS_PREFIX'] ?? 'nvl-metrics-nest',
  },
  queue: {
    connection: {
      host: queue.hostname,
      port: Number(queue.port),
      username: decodeURIComponent(queue.username),
      password: decodeURIComponent(queue.password),
      db: Number(queue.pathname.slice(1) || 0),
    },
    prefix: process.env['QUEUE_BULLMQ_KEY_PREFIX'] ?? 'nvl-metrics-nest',
  },
};

// The topic of the shop's events; the scenario suite gives each run a topic of its own.
const domain = process.env['SHOP_TOPIC_DOMAIN'] ?? 'nvl-metrics';

/** An order was placed: the stock handler takes the bikes off the shelf. */
export const ORDER_PLACED = `${domain}.order-placed`;
/** The queue of the receipts. */
export const RECEIPTS = 'orders.send-receipt';
