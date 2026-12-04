// The stock feed of the shop as server-sent events: a feed of its own per reader, one ticker
// shared by every reader, and what the scenarios read of the process meanwhile.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './feed/feed.controller.ts';
import './feed/ticker.controller.ts';
import './feed/runs.controller.ts';
import './probe/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
