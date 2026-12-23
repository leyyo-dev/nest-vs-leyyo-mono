// The entry point: the GitHub webhook of the shop on `@leyyo/webhook-receiver`, its handled ids
// in the memory of the one process the scenarios run.
import './app-setup.service.ts';
import './hooks.config.ts';
import './hooks.controller.ts';
import { lifecycle } from '@leyyo/core';
import { webhookReceivers } from '@leyyo/webhook-receiver';

webhookReceivers.attachMemory('main', { memory: { reason: 'one process of the comparison' } });

await lifecycle.start();
