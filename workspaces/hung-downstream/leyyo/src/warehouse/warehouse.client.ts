import { config, Injectable } from '@leyyo/core';
import { HttpClient } from '@leyyo/http';
import { WarehouseConfig } from './warehouse.config.ts';

/** What the warehouse answers for an article. */
export interface Stock {
  readonly sku: string;
  readonly available: number;
}

/**
 * The clients of the warehouse service, a service of the same system: one per row of the topic,
 * each with one more protection. A real shop has the last one only.
 */
@Injectable()
export class WarehouseClient {
  /** No time limit written. */
  readonly bare = new HttpClient({
    name: 'warehouse-bare',
    baseUrl: config.get(WarehouseConfig).baseUrl,
    audience: 'internal',
  });

  /** A time limit. */
  readonly limited = new HttpClient({
    name: 'warehouse-limited',
    baseUrl: config.get(WarehouseConfig).baseUrl,
    audience: 'internal',
    timeoutMs: config.get(WarehouseConfig).timeoutMs,
  });

  /** A time limit and two more tries, their waits doubled and spread at random. */
  readonly retried = new HttpClient({
    name: 'warehouse-retried',
    baseUrl: config.get(WarehouseConfig).baseUrl,
    audience: 'internal',
    timeoutMs: config.get(WarehouseConfig).timeoutMs,
    retry: { times: 2, delayMs: config.get(WarehouseConfig).retryDelayMs },
  });

  /** The time limit, the tries and a circuit breaker. */
  readonly guarded = new HttpClient({
    name: 'warehouse',
    baseUrl: config.get(WarehouseConfig).baseUrl,
    audience: 'internal',
    timeoutMs: config.get(WarehouseConfig).timeoutMs,
    retry: { times: 2, delayMs: config.get(WarehouseConfig).retryDelayMs },
    circuit: {
      failureRate: 0.5,
      windowSize: 10,
      minimumCalls: 4,
      halfOpenCalls: 2,
      openMs: config.get(WarehouseConfig).openMs,
    },
  });
}
