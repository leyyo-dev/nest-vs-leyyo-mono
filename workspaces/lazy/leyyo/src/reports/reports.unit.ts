import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The reports area: its service and PDFKit are imported by the first request that asks for them.
defineUnit(FQN.of('ReportsUnit'), {
  entries: { 'velo.shop.ReportsService': () => import('./reports.service.ts') },
});
