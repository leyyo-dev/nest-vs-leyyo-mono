// The inventory service, SDK "renamed".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './texts/texts-setup.service.ts';
import './server/renamed/inventory.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
