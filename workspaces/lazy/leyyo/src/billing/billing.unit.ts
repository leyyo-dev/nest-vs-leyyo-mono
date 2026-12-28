import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The billing area: its service and the Stripe SDK are imported by the first request that asks for them.
defineUnit(FQN.of('BillingUnit'), {
  entries: { 'velo.shop.BillingService': () => import('./billing.service.ts') },
});
