// NestJS on the Express adapter, its default: slow clients against the time limits of Node.js,
// which NestJS and Express leave as they are, and against the ones set by hand on the server.
import { describeNest } from './nest-scenarios.ts';

describeNest({
  name: 'Express',
  entry: 'main',
  tightEntry: 'tight.main',
  ids: [924, 925, 926, 927, 928],
  limits: {
    headersTimeout: 60_000,
    requestTimeout: 300_000,
    keepAliveTimeout: 5_000,
    timeout: 0,
    connectionsCheckingInterval: 30_000,
    maxConnections: 0,
  },
  isIdleCutEarly: true,
  tightBy: 'by hand on getHttpServer()',
  fastCheckBy: 'by hand as a property of the server: NestJS creates the server itself',
  timeoutAnswer: 'HTTP/1.1 408 Request Timeout\r\nConnection: close\r\n\r\n',
});
