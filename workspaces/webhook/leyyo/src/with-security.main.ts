// The entry point of the row "with `@leyyo/security`": the webhook with `@Public()` next to
// `@VerifyWebhook`, as the README of `@leyyo/webhook-receiver` says for such an application.
import './app-setup.service.ts';
import './hooks.config.ts';
import './public-hooks.controller.ts';
import { lifecycle } from '@leyyo/core';
import { webhookReceivers } from '@leyyo/webhook-receiver';

webhookReceivers.attachMemory('main', { memory: { reason: 'one process of the comparison' } });

await lifecycle.start();
