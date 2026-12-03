import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { StockHttpApi } from '../stock/stock-http.api.ts';
import { StockRemoteConfig } from './stock-remote.config.ts';

/** Calls the stock service over HTTP, through its contract. */
@Remote({ baseUrl: () => config.get(StockRemoteConfig).baseUrl })
export class StockRemote extends StockHttpApi {}
