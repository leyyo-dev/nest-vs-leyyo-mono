// The entry point of the 50-route application: every controller is imported at the start,
// with its service and its DTOs (the list is written by commands/generate.cjs).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './ping.controller.ts';
import './resources/bikes/bike.controller.ts';
import './resources/helmets/helmet.controller.ts';
import './resources/locks/lock.controller.ts';
import './resources/lights/light.controller.ts';
import './resources/tires/tire.controller.ts';
import './resources/saddles/saddle.controller.ts';
import './resources/pedals/pedal.controller.ts';
import './resources/chains/chain.controller.ts';
import './resources/brakes/brake.controller.ts';
import './resources/baskets/basket.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
