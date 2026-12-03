// Mistake 1: the controller takes a service that was never registered.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './provider/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
