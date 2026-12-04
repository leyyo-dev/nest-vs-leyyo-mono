// NestJS on the Fastify adapter, the community row: slow clients against the time limits Fastify
// sets (no limit for the whole request), and against the ones given in its options.
import { describeNest } from './nest-scenarios.ts';

describeNest({
  name: 'Fastify',
  entry: 'fastify.main',
  tightEntry: 'tight-fastify.main',
  ids: [929, 930, 931, 932, 933],
  limits: {
    headersTimeout: 60_000,
    requestTimeout: 0,
    keepAliveTimeout: 72_000,
    timeout: 0,
    connectionsCheckingInterval: 30_000,
    maxConnections: 0,
  },
  isIdleCutEarly: false,
  tightBy: 'in the options of FastifyAdapter',
  fastCheckBy: 'in the http option of FastifyAdapter',
  timeoutAnswer:
    'HTTP/1.1 408 Request Timeout\r\nContent-Length: 71\r\nContent-Type: application/json\r\n\r\n{"error":"Request Timeout","message":"Client Timeout","statusCode":408}',
});
