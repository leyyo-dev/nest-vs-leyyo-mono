import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { StockApi } from '../stock/stock.api.ts';
import { StockRemoteConfig } from './stock-remote.config.ts';

/** Calls the stock service through its contract. */
@Remote({ baseUrl: () => config.get(StockRemoteConfig).baseUrl })
export class StockRemote extends StockApi {}
