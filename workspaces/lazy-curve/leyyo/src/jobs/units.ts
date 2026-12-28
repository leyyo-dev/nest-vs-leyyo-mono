import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The services of the four jobs as units: each is imported, with its package, by the first run that
// asks for it.
defineUnit(FQN.of('NotificationsUnit'), {
  entries: { 'velo.shop.NotificationsService': () => import('../areas/notifications.service.ts') },
});
defineUnit(FQN.of('BillingUnit'), {
  entries: { 'velo.shop.BillingService': () => import('../areas/billing.service.ts') },
});
defineUnit(FQN.of('ReportsUnit'), {
  entries: { 'velo.shop.ReportsService': () => import('../areas/reports.service.ts') },
});
defineUnit(FQN.of('AdminUnit'), {
  entries: { 'velo.shop.AdminService': () => import('../areas/admin.service.ts') },
});
