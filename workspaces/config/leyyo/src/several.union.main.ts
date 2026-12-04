// The config of the shop with one mistake of another kind: the union of the DTO field.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/probe.controller.ts';
import './several/prices.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
