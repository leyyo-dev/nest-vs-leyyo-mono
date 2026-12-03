import { join } from 'node:path';

/** Where the servers and the other service are; the same keys as the Leyyo side where it has one. */
export const ENV = {
  database: {
    host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
    port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
    database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
    username: process.env['SQL_POSTGRES_USER'] ?? '',
    password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  },
  outboxSchema: process.env['OUTBOX_SCHEMA'] ?? 'nest_outbox',
  brokers: (process.env['BROKER_KAFKA_BROKERS'] ?? 'localhost:39095').split(';'),
  /** The consumer group of the orders service. */
  groupId: process.env['KAFKA_GROUP_ID'] ?? 'nvl-context-nest',
  /** The event of bikes held back; the scenario suite gives each run a topic of its own. */
  stockReserved: `${process.env['SAMPLE_TOPIC_DOMAIN'] ?? 'stock'}.stock-reserved`,
  stockUrl: process.env['STOCK_URL'] ?? 'http://127.0.0.1:7262',
  stockGrpcUrl: process.env['STOCK_GRPC_URL'] ?? '127.0.0.1:7264',
  grpcUrl: `127.0.0.1:${process.env['GRPC_PORT'] ?? '7264'}`,
  protoPath: join(import.meta.dirname, '../proto/stock.proto'),
};
