// The shop that changes while it runs: log levels and config values through the hub,
// texts through the webhook of the text server.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './hub/hub-setup.service.ts';
import './logs/logs.controller.ts';
import './limits/limits.controller.ts';
import './texts/texts-setup.service.ts';
import './texts/text-webhook.ts';
import './orders/orders.controller.ts';
import { lifecycle } from '@leyyo/core';
import { configChanges, settingsChanges } from '@leyyo/app-config';
import { hubAreas } from '@leyyo/app-hub';
import { logLevels } from '@leyyo/log-levels';

logLevels.install();
hubAreas.logger(logLevels);
hubAreas.config(configChanges, settingsChanges);

await lifecycle.start();
