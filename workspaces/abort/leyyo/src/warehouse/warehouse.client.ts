import { config, Injectable } from '@leyyo/core';
import { HttpClient } from '@leyyo/http';
import { WarehouseConfig } from './warehouse.config.ts';

/** What the warehouse answers for a stock count. */
export interface Stock {
  readonly run: string;
  readonly available: number;
}

/** The client of the warehouse service, a service of the same system. */
@Injectable()
export class WarehouseClient {
  readonly http = new HttpClient({
    baseUrl: config.get(WarehouseConfig).baseUrl,
    timeoutMs: config.get(WarehouseConfig).timeoutMs,
    audience: 'internal',
  });
}
