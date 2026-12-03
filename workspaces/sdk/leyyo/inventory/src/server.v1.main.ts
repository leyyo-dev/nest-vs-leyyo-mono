// The inventory service, SDK "v1".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './texts/texts-setup.service.ts';
import './server/v1/inventory.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
