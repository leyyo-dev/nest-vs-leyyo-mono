import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The rentals area: its service and Luxon are imported by the first request that asks for them.
defineUnit(FQN.of('RentalsUnit'), {
  entries: { 'velo.shop.RentalsService': () => import('./rentals.service.ts') },
});
