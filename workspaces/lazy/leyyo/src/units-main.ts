// The entry point of the units row: each area's controller is imported here; its service, with
// the package it needs, is a unit (`defineUnit`), taken by the controller through `lazyEntry` and
// imported by the first request that asks for it.
import { lifecycle } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import './ping.controller.ts';
import './rentals/rentals.unit.ts';
import './rentals/rentals.controller.ts';
import './billing/billing.unit.ts';
import './billing/billing.controller.ts';
import './reports/reports.unit.ts';
import './reports/reports.controller.ts';
import './notifications/notifications.unit.ts';
import './notifications/notifications.controller.ts';
import './admin/admin.unit.ts';
import './admin/admin.controller.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();

await lifecycle.start();
