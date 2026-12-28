import { config } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { InventoryApi } from '@leyyo/vs-nest-sdk-leyyo-inventory-sdk';
import { InventoryRemoteConfig } from './inventory-remote.config.ts';

/** Calls the inventory service through its SDK. */
@Remote({ baseUrl: () => config.get(InventoryRemoteConfig).baseUrl })
export class InventoryRemote extends InventoryApi {}
