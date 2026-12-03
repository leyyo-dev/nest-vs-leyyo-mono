import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { InventoryApi } from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk';
import { UpstreamConfig } from './upstream.config.ts';

/** Calls the central inventory through the SDK. */
@Remote({ baseUrl: () => config.get(UpstreamConfig).baseUrl })
export class CentralInventoryRemote extends InventoryApi {}
