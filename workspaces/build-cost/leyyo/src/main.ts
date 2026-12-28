// Starts the application, as `leyyo new` writes its entry: the records of `leyyo extract` first, then
// the setup and the controllers of the feature areas.
import { lifecycle } from '@leyyo/core';
import './leyyo/gen/lazy.ts';
import './shop/app-setup.service.ts';
import './ping.controller.ts';
import './areas.ts';

await lifecycle.start();
