import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { StockApi } from '#stock-api';
import { StockRemoteConfig } from './stock-remote.config.ts';

/** Calls the stock service through its contract. */
@Remote({ baseUrl: () => config.get(StockRemoteConfig).baseUrl, timeoutMs: 3000 })
export class StockRemote extends StockApi {}
