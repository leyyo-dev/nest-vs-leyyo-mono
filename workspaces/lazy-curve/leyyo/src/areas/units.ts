import { defineUnit } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

// The twenty areas as units: each service, with its package, is imported by the first request
// that asks for it.
defineUnit(FQN.of('RentalsUnit'), {
  entries: { 'velo.shop.RentalsService': () => import('./rentals.service.ts') },
});
defineUnit(FQN.of('CouponsUnit'), {
  entries: { 'velo.shop.CouponsService': () => import('./coupons.service.ts') },
});
defineUnit(FQN.of('ProfilesUnit'), {
  entries: { 'velo.shop.ProfilesService': () => import('./profiles.service.ts') },
});
defineUnit(FQN.of('ContactsUnit'), {
  entries: { 'velo.shop.ContactsService': () => import('./contacts.service.ts') },
});
defineUnit(FQN.of('BillingUnit'), {
  entries: { 'velo.shop.BillingService': () => import('./billing.service.ts') },
});
defineUnit(FQN.of('SignupUnit'), {
  entries: { 'velo.shop.SignupService': () => import('./signup.service.ts') },
});
defineUnit(FQN.of('ReviewsUnit'), {
  entries: { 'velo.shop.ReviewsService': () => import('./reviews.service.ts') },
});
defineUnit(FQN.of('SettingsUnit'), {
  entries: { 'velo.shop.SettingsService': () => import('./settings.service.ts') },
});
defineUnit(FQN.of('ReportsUnit'), {
  entries: { 'velo.shop.ReportsService': () => import('./reports.service.ts') },
});
defineUnit(FQN.of('ConfigUnit'), {
  entries: { 'velo.shop.ConfigService': () => import('./config.service.ts') },
});
defineUnit(FQN.of('WebhooksUnit'), {
  entries: { 'velo.shop.WebhooksService': () => import('./webhooks.service.ts') },
});
defineUnit(FQN.of('MaintenanceUnit'), {
  entries: { 'velo.shop.MaintenanceService': () => import('./maintenance.service.ts') },
});
defineUnit(FQN.of('NotificationsUnit'), {
  entries: { 'velo.shop.NotificationsService': () => import('./notifications.service.ts') },
});
defineUnit(FQN.of('BackupsUnit'), {
  entries: { 'velo.shop.BackupsService': () => import('./backups.service.ts') },
});
defineUnit(FQN.of('CatalogUnit'), {
  entries: { 'velo.shop.CatalogService': () => import('./catalog.service.ts') },
});
defineUnit(FQN.of('EventsUnit'), {
  entries: { 'velo.shop.EventsService': () => import('./events.service.ts') },
});
defineUnit(FQN.of('AdminUnit'), {
  entries: { 'velo.shop.AdminService': () => import('./admin.service.ts') },
});
defineUnit(FQN.of('LedgerUnit'), {
  entries: { 'velo.shop.LedgerService': () => import('./ledger.service.ts') },
});
defineUnit(FQN.of('LiveUnit'), {
  entries: { 'velo.shop.LiveService': () => import('./live.service.ts') },
});
defineUnit(FQN.of('InventoryUnit'), {
  entries: { 'velo.shop.InventoryService': () => import('./inventory.service.ts') },
});
