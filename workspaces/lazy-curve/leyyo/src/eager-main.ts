// The entry point of the eager row, with twenty feature areas: every controller is imported here,
// with its service and the package it needs, as a team writes it without lazy loading.
import { lifecycle } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import './ping.controller.ts';
import './eager/rentals.controller.ts';
import './eager/coupons.controller.ts';
import './eager/profiles.controller.ts';
import './eager/contacts.controller.ts';
import './eager/billing.controller.ts';
import './eager/signup.controller.ts';
import './eager/reviews.controller.ts';
import './eager/settings.controller.ts';
import './eager/reports.controller.ts';
import './eager/config.controller.ts';
import './eager/webhooks.controller.ts';
import './eager/maintenance.controller.ts';
import './eager/notifications.controller.ts';
import './eager/backups.controller.ts';
import './eager/catalog.controller.ts';
import './eager/events.controller.ts';
import './eager/admin.controller.ts';
import './eager/ledger.controller.ts';
import './eager/live.controller.ts';
import './eager/inventory.controller.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();

await lifecycle.start();
