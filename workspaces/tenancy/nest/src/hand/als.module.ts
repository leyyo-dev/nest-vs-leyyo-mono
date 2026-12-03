import { AsyncLocalStorage } from 'node:async_hooks';
import { Module } from '@nestjs/common';

/** What a call of the shops carries: the shop (tenant) of the caller. */
export interface TenantStore {
  readonly tenantId: string | undefined;
}

/** The async local storage of the application, as the NestJS recipe provides it. */
@Module({
  providers: [{ provide: AsyncLocalStorage, useValue: new AsyncLocalStorage<TenantStore>() }],
  exports: [AsyncLocalStorage],
})
export class AlsModule {}
