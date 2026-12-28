// The entry point: two bike shops, `north` and `south`, in one application. The shop of a call
// comes from its `Tenant-Id` header into the context; the entity layer and the cache read it there.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import { lifecycle, pipeline } from '@leyyo/core';
import { CacheMemory } from '@leyyo/cache/testing';
import { entityContext } from '@leyyo/entity';
import { MemoryRecordStore } from '@leyyo/record/testing';
import { shopCtx } from './shop-ctx.ts';
import { tenantEnricher } from './tenant.enricher.ts';

// The stores of the sample run in the process: the memory record store and the memory cache of
// the packages' testing entries stand in for a database and a cache server.
MemoryRecordStore.create().attach();
CacheMemory.create('main').configure({ prefix: 'velo' }).attach();

entityContext.use({ isolation: { tenant: () => shopCtx.tenantId } });
pipeline.use(tenantEnricher);

await lifecycle.start();
