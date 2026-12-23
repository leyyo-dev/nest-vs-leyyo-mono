// The entry point: two features of the shop on the price list.
import './app-setup.service.ts';
import './price.controller.ts';
import './orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
