// The entry point: a controller asks for a mailer nobody provides. The start fails and names the
// key and the accessor (`leyyo.core.di.no-provider`).
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './receipts.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
