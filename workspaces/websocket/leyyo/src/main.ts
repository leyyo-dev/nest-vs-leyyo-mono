// The entry point: live news over WebSocket (`/ws` on the same port). A client must authenticate
// within 1 s through the `auth` message, or it is closed with 1008.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './token-security.ts';
import './news.controller.ts';
import './feed.controller.ts';
import './feed.service.ts';
import './news.gateway.ts';
import './ws-setup.service.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
