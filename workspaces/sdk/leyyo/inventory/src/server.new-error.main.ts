// The inventory service, SDK "new-error".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './texts/texts-setup.service.ts';
import './server/new-error/inventory.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
