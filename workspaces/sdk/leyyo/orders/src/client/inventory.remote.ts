import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { InventoryApi } from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk';
import { InventoryRemoteConfig } from './inventory-remote.config.ts';

/** Calls the inventory service through its SDK. */
@Remote({ baseUrl: () => config.get(InventoryRemoteConfig).baseUrl })
export class InventoryRemote extends InventoryApi {}
