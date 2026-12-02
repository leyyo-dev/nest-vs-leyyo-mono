// The entry point of the eager row: the five controllers are imported here, each with its service
// and the package it needs, as a team writes it without lazy loading.
import { lifecycle } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import './ping.controller.ts';
import './eager/rentals.controller.ts';
import './eager/billing.controller.ts';
import './eager/reports.controller.ts';
import './eager/notifications.controller.ts';
import './eager/admin.controller.ts';

NodeHttpProvider.create()
  .http({ port: Number(process.env['PORT'] ?? 7261), host: '127.0.0.1' })
  .attach();

await lifecycle.start();
