import { Config, Field } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where the inventory service is and how long a call waits for it (`INVENTORY_REMOTE_*`). */
@Config(FQN.of('InventoryRemoteConfig'), { prefix: 'INVENTORY_REMOTE' })
export class InventoryRemoteConfig {
  /** `INVENTORY_REMOTE_BASE_URL`: the address of the inventory service. */
  @Field('leyyo.core.PlainText')
  baseUrl = 'http://127.0.0.1:7261';
  /** `INVENTORY_REMOTE_TIMEOUT_MS`: the longest wait for an answer. */
  @Field('leyyo.core.Integer')
  timeoutMs = 3000;
}
