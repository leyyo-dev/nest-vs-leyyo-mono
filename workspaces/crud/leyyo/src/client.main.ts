// The sales desk: a second service, which calls the bike service at `BIKE_REMOTE_BASE_URL`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './client/http-client-setup.service.ts';
import './client/desk.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
