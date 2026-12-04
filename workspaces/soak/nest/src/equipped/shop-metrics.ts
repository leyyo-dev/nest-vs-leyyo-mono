import { makeCounterProvider, makeHistogramProvider } from '@willsoto/nestjs-prometheus';

/**
 * The metrics the team defines, as the "written" row of `workspaces/metrics`: the Prometheus
 * naming practice and the route template as the label.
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
];
