import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The admin area: its service and ExcelJS are imported by the first request that asks for them.
defineUnit(FQN.of('AdminUnit'), {
  entries: { 'velo.shop.AdminService': () => import('./admin.service.ts') },
});
