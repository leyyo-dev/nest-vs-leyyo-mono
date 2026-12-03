import { HttpModule } from '@nestjs/axios';
import { Module, type DynamicModule } from '@nestjs/common';
import { InventoryClient } from './inventory.client.ts';

/** Where the inventory service is and how long a call waits for it. */
export interface InventoryClientOptions {
  baseUrl: string;
  timeoutMs: number;
}

/** Gives a service the client of the inventory service. */
@Module({})
export class InventoryClientModule {
  /** The module with an `HttpService` of its own for the inventory service. */
  static register(options: InventoryClientOptions): DynamicModule {
    return {
      module: InventoryClientModule,
      imports: [HttpModule.register({ baseURL: options.baseUrl, timeout: options.timeoutMs })],
      providers: [InventoryClient],
      exports: [InventoryClient],
    };
  }
}
