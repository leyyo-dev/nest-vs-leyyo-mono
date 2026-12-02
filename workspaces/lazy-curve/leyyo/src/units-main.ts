// The entry point of the units row, with twenty feature areas. Each area's controller is imported
// here; its service, with the package it needs, is a unit (`defineUnit`), taken by the controller
// through `lazyEntry` and imported by the first request that asks for it.
import { lifecycle } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import './ping.controller.ts';
import './areas/units.ts';
import './areas/rentals.controller.ts';
import './areas/coupons.controller.ts';
import './areas/profiles.controller.ts';
import './areas/contacts.controller.ts';
import './areas/billing.controller.ts';
import './areas/signup.controller.ts';
import './areas/reviews.controller.ts';
import './areas/settings.controller.ts';
import './areas/reports.controller.ts';
import './areas/config.controller.ts';
import './areas/webhooks.controller.ts';
import './areas/maintenance.controller.ts';
import './areas/notifications.controller.ts';
import './areas/backups.controller.ts';
import './areas/catalog.controller.ts';
import './areas/events.controller.ts';
import './areas/admin.controller.ts';
import './areas/ledger.controller.ts';
import './areas/live.controller.ts';
import './areas/inventory.controller.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();

await lifecycle.start();
