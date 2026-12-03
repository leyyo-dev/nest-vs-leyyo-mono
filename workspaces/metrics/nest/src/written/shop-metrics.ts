import { makeCounterProvider, makeHistogramProvider } from '@willsoto/nestjs-prometheus';

/**
 * The metrics the team defines: the names, the units and the labels are its own choice. Here they
 * follow the Prometheus naming practice (`_total`, base units) and the route template.
 */
export const SHOP_METRICS = [
  makeCounterProvider({
    name: 'http_server_requests_total',
    help: 'HTTP requests the service answered',
    labelNames: ['method', 'route', 'status'],
  }),
  makeHistogramProvider({
    name: 'http_server_request_duration_seconds',
    help: 'Duration of the HTTP requests',
    labelNames: ['method', 'route'],
  }),
  makeCounterProvider({
    name: 'kafka_messages_consumed_total',
    help: 'Kafka messages the handlers took',
    labelNames: ['topic', 'result'],
  }),
  makeHistogramProvider({
    name: 'kafka_message_duration_seconds',
    help: 'Duration of the Kafka handlers',
    labelNames: ['topic'],
  }),
];
