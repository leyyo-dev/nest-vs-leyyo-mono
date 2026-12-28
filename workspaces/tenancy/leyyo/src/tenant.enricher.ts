import { CALL_REQUEST, defineEnricher } from '@leyyo/core';
import { shopCtx } from './shop-ctx.ts';
import { FQN } from './leyyo/namespace.ts';

/**
 * Reads the shop of the caller from the `Tenant-Id` header: a stand-in for the claim of a token,
 * the same on the NestJS side. A call without the header gets no tenant.
 */
export const tenantEnricher = defineEnricher({ fqn: FQN.of('Tenant'), contexts: ['http'] });
tenantEnricher.setCallback((ctx) => {
  const tenant = ctx.find(CALL_REQUEST)?.headers['tenant-id'];
  if (typeof tenant === 'string') {
    shopCtx.set('tenantId', tenant);
  }
});
